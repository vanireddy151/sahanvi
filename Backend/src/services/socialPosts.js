const SocialPost = require("../models/SocialPost");
const Order = require("../models/Order");
const { fail, text } = require("../utils/http");
const meta = require("./meta");
const { forInstagram, forFacebook, isOurFile, shopLink } = require("./marketingFiles");

const PLACES = ["instagram", "facebook"];
const HOLD_MS = 10 * 60 * 1000;
const MOST_TRIES = 5;
// A post found later than this was missed while the server was off.
const LATE_MS = 12 * 60 * 60 * 1000;
const settings = { wait: 3000, looks: 8 };
const pause = () => new Promise((resolve) => setTimeout(resolve, settings.wait));

function readPost(body) {
  const kind = text(body.kind, 20);
  const media = (Array.isArray(body.media) ? body.media : []).slice(0, 10).map((item) => ({ url: text(item?.url, 600), width: Number(item?.width) || 0, height: Number(item?.height) || 0 }));
  if (!["photo", "carousel", "reel"].includes(kind)) fail(400, "Please choose what to post.");
  if (!media.length) fail(400, kind === "reel" ? "Please add a video." : "Please add a photo.");
  if (media.some((item) => !isOurFile(item.url))) fail(400, "Please upload the file again.");
  const caption = text(body.caption, 5000);
  if (caption.length > 2200) fail(400, "The caption is too long. Instagram allows 2,200 letters.");
  if ((caption.match(/#[\p{L}\p{N}_]+/gu) || []).length > 30) fail(400, "Instagram allows at most 30 hashtags.");
  return { kind: kind === "reel" ? kind : media.length > 1 ? "carousel" : "photo", media: kind === "reel" ? media.slice(0, 1) : media, caption, firstComment: text(body.firstComment, 1000), sareeCode: text(body.sareeCode, 40).toUpperCase() };
}

// `when` is a date to post on, "now", or nothing for a draft.
async function savePost(id, body) {
  const fields = readPost(body);
  const wanted = PLACES.filter((place) => body.places?.includes(place));
  for (const place of PLACES) fields[place] = { state: wanted.includes(place) ? "waiting" : "off" };
  fields.state = "draft";
  fields.scheduledAt = null;
  if (body.when) {
    const at = body.when === "now" ? new Date() : new Date(body.when);
    if (Number.isNaN(at.getTime())) fail(400, "Please choose the date and time.");
    if (body.when !== "now" && at < new Date(Date.now() - 60 * 1000)) fail(400, "This time has already passed. Please choose a later one.");
    if (!wanted.length) fail(400, "Please choose Instagram, Facebook or both.");
    const account = await meta.status();
    if (!account.connected) fail(409, "Please connect Instagram and Facebook first. You can save this as a draft.");
    if (wanted.includes("instagram") && !account.instagramId) fail(409, "No Instagram account is linked to your Facebook Page yet.");
    Object.assign(fields, { state: "scheduled", scheduledAt: at });
  } else if (body.draftDate) {
    const at = new Date(body.draftDate);
    if (!Number.isNaN(at.getTime())) fields.scheduledAt = at;
  }
  if (!id) return SocialPost.create(fields);
  const post = await SocialPost.findOneAndUpdate({ _id: id, state: { $in: ["draft", "scheduled"] } }, fields, { returnDocument: "after" });
  return post || fail(409, "This post is already going out, so it cannot be changed.");
}

async function removePost(id) {
  const gone = await SocialPost.findOneAndDelete({ _id: id, state: { $ne: "posting" } });
  if (!gone) fail(409, "This post is going out now. Please try again in a few minutes.");
}

// Tries again only where it failed, never where it is already up.
async function retryPost(id) {
  const post = await SocialPost.findOne({ _id: id, state: { $in: ["failed", "partly"] } });
  if (!post) fail(409, "This post does not need another try.");
  if (!(await meta.isConnected())) fail(409, "Please connect Instagram and Facebook first.");
  for (const place of PLACES) {
    // Keep `startedAt`, so that an earlier try that did go through is noticed.
    if (post[place].state === "failed") Object.assign(post[place], { state: post[place].startedAt ? "publishing" : "waiting", error: "", tries: 0 });
  }
  Object.assign(post, { state: "scheduled", scheduledAt: new Date(), busyUntil: null });
  await post.save();
  return post;
}

const captionFor = (post, place) => {
  if (place === "instagram") return post.caption;
  return [post.caption, post.sareeCode ? `See this saree: ${shopLink(post.sareeCode, "facebook", post._id)}` : ""].filter(Boolean).join("\n\n");
};

async function makeContainer(post, account) {
  const create = (params) => meta.graph(`${account.instagramId}/media`, { method: "POST", token: account.page, params }).then((made) => made.id);
  const caption = captionFor(post, "instagram");
  if (post.kind === "reel") return create({ media_type: "REELS", video_url: post.media[0].url, caption, share_to_feed: true });
  if (post.kind === "photo") return create({ image_url: forInstagram(post.media[0]), caption });
  const children = [];
  for (const item of post.media) children.push(await create({ image_url: forInstagram(item, true), is_carousel_item: true }));
  return create({ media_type: "CAROUSEL", children: children.join(","), caption });
}

// True once it is up. False means "look again in a minute".
async function toInstagram(post, account) {
  const mine = post.instagram;
  const publish = async () => {
    Object.assign(mine, { state: "publishing", startedAt: new Date() });
    await post.save();
    mine.postId = (await meta.graph(`${account.instagramId}/media_publish`, { method: "POST", token: account.page, params: { creation_id: mine.containerId } })).id;
    return true;
  };
  if (!mine.containerId) {
    mine.containerId = await makeContainer(post, account);
    Object.assign(mine, { state: "making" });
    await post.save();
  }
  for (let look = 0; look < settings.looks; look += 1) {
    const { status_code: code } = await meta.graph(mine.containerId, { token: account.page, params: { fields: "status_code" } });
    if (code === "FINISHED") return publish();
    if (code === "PUBLISHED") {
      // An earlier try went through without us hearing back.
      const recent = await meta.graph(`${account.instagramId}/media`, { token: account.page, params: { fields: "id,caption,timestamp", limit: 20 } });
      mine.postId = recent.data?.find((item) => (item.caption || "") === post.caption && (!mine.startedAt || new Date(item.timestamp) >= new Date(mine.startedAt - 120000)))?.id || "";
      return true;
    }
    if (code === "ERROR" || code === "EXPIRED") {
      mine.containerId = "";
      mine.startedAt = undefined;
      if (code === "EXPIRED") throw Object.assign(new Error("Instagram took too long with this post."), { retry: true });
      throw new Error(post.kind === "reel" ? "Instagram could not use this video. Use an MP4 of 3 seconds to 15 minutes, standing upright." : "Instagram could not use this photo. Please try another one.");
    }
    await pause();
  }
  return false;
}

async function toFacebook(post, account) {
  const mine = post.facebook;
  const caption = captionFor(post, "facebook");
  const send = (path, params) => meta.graph(`${account.pageId}/${path}`, { method: "POST", token: account.page, params });
  const reel = post.kind === "reel";
  if (mine.startedAt) {
    // We never heard back from the last try, so see whether it is there.
    const words = reel ? "description" : "message";
    const recent = await meta.graph(`${account.pageId}/${reel ? "videos" : "feed"}`, { token: account.page, params: { fields: `id,${words},created_time`, limit: 25 } });
    const there = recent.data?.find((item) => (item[words] || "").trim() === caption.trim() && new Date(item.created_time) >= new Date(mine.startedAt - 120000));
    if (there) {
      mine.postId = there.id;
      return true;
    }
  }
  const attached = [];
  if (post.kind === "carousel") for (const item of post.media) attached.push({ media_fbid: (await send("photos", { url: forFacebook(item), published: false })).id });

  Object.assign(mine, { state: "publishing", startedAt: new Date() });
  await post.save();
  try {
    const made = reel ? await send("videos", { file_url: post.media[0].url, description: caption })
      : attached.length ? await send("feed", { message: caption, attached_media: attached })
      : await send("photos", { url: forFacebook(post.media[0]), caption });
    mine.postId = made.post_id || made.id;
    return true;
  } catch (error) {
    // A clear "no" means nothing was posted, so there is nothing to look for.
    if (!error.unclear) mine.startedAt = undefined;
    throw error;
  }
}

const senders = { instagram: toInstagram, facebook: toFacebook };

async function afterPosting(post, place, account) {
  const mine = post[place];
  Object.assign(mine, { state: "done", error: "" });
  await post.save();
  if (!mine.postId) return;
  const field = place === "instagram" ? "permalink" : "permalink_url";
  const found = await meta.graph(mine.postId, { token: account.page, params: { fields: field } }).catch(() => ({}));
  const link = found[field] || "";
  mine.link = link.startsWith("/") ? `https://www.facebook.com${link}` : link;
  if (post.firstComment) {
    await meta.graph(`${mine.postId}/comments`, { method: "POST", token: account.page, params: { message: post.firstComment } })
      .catch((error) => { mine.commentError = `The first comment was not added. ${error.message}`; });
  }
}

async function sendPost(post) {
  const account = await meta.connected().catch((error) => ({ error }));
  const late = Date.now() - post.scheduledAt > LATE_MS && PLACES.every((place) => !post[place].startedAt && !post[place].containerId);
  for (const place of PLACES) {
    const mine = post[place];
    if (["off", "done", "failed"].includes(mine.state)) continue;
    try {
      if (account.error) throw account.error;
      if (late) throw new Error("This was missed because the server was off at that time. Press Try again to post it now.");
      if (await senders[place](post, account)) await afterPosting(post, place, account);
    } catch (error) {
      mine.tries += 1;
      if (!error.retry || mine.tries >= MOST_TRIES) Object.assign(mine, { state: "failed", error: text(error.message, 400) });
    }
  }
  const used = PLACES.map((place) => post[place].state).filter((state) => state !== "off");
  const done = used.filter((state) => state === "done").length;
  const over = used.every((state) => ["done", "failed"].includes(state));
  post.state = !over ? "posting" : done === used.length ? "posted" : done ? "partly" : "failed";
  if (over && done) post.postedAt ||= new Date();
  post.busyUntil = null;
  await post.save();
}

let running = false;
// Called every minute. Safe if two run at once: each post is taken by one.
async function publishDue() {
  if (running) return;
  running = true;
  try {
    const seen = [];
    while (seen.length < 20) {
      const now = new Date();
      const post = await SocialPost.findOneAndUpdate(
        { state: { $in: ["scheduled", "posting"] }, scheduledAt: { $lte: now }, $or: [{ busyUntil: null }, { busyUntil: { $lt: now } }], _id: { $nin: seen } },
        { state: "posting", busyUntil: new Date(now.getTime() + HOLD_MS) },
        { sort: { scheduledAt: 1 }, returnDocument: "after" }
      );
      if (!post) return;
      seen.push(post._id);
      await sendPost(post);
    }
  } finally {
    running = false;
  }
}

// Likes and comment counts for the last month's posts.
async function refreshPosts() {
  const account = await meta.connected();
  const posts = await SocialPost.find({ state: { $in: ["posted", "partly"] }, postedAt: { $gt: new Date(Date.now() - 30 * 86400000) } }).sort({ postedAt: -1 }).limit(40);
  for (const post of posts) {
    if (post.instagram.postId) {
      const seen = await meta.graph(post.instagram.postId, { token: account.page, params: { fields: "like_count,comments_count" } }).catch(() => null);
      if (seen) Object.assign(post.instagram, { likes: seen.like_count || 0, comments: seen.comments_count || 0 });
    }
    if (post.facebook.postId) {
      const seen = await meta.graph(post.facebook.postId, { token: account.page, params: { fields: "likes.summary(true).limit(0),comments.summary(true).limit(0)" } }).catch(() => null);
      if (seen) Object.assign(post.facebook, { likes: seen.likes?.summary?.total_count || 0, comments: seen.comments?.summary?.total_count || 0 });
    }
    await post.save();
  }
  return posts;
}

async function listPosts() {
  const [posts, sales] = await Promise.all([
    SocialPost.find().sort({ scheduledAt: -1, createdAt: -1 }).limit(400).lean(),
    Order.aggregate([{ $match: { paymentStatus: "paid", cameFrom: { $gt: "" } } }, { $group: { _id: "$cameFrom", orders: { $sum: 1 }, total: { $sum: "$subtotal" } } }])
  ]);
  return posts.map((post) => {
    const sale = sales.find((item) => item._id === `facebook-${post._id}`);
    return { ...post, orders: sale?.orders || 0, sales: sale?.total || 0 };
  });
}

// Waiting posts go back to drafts when the accounts are disconnected.
const holdAll = () => SocialPost.updateMany({ state: "scheduled" }, { state: "draft" });

module.exports = { settings, savePost, removePost, retryPost, publishDue, refreshPosts, listPosts, holdAll };
