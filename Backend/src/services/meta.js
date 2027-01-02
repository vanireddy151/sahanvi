// Instagram and Facebook: https://developers.facebook.com/docs/graph-api
const crypto = require("crypto");
const SocialAccount = require("../models/SocialAccount");
const { fail, text } = require("../utils/http");
const { frontendUrl } = require("../utils/email");
const { seal, open } = require("../utils/secretBox");

const VERSION = "v27.0";
const GRAPH = `https://graph.facebook.com/${VERSION}`;
const POSTING = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "pages_manage_engagement", "pages_read_user_content", "instagram_basic", "instagram_content_publish", "instagram_manage_comments", "business_management"];
const ADS = ["ads_management", "ads_read", "leads_retrieval", "pages_manage_ads"];
const SECRETS = "+userToken +pageToken";

const clean = (value) => (value || "").replace(/["'\s]/g, "");
const appId = () => clean(process.env.META_APP_ID);
const appSecret = () => clean(process.env.META_APP_SECRET);
const appReady = () => Boolean(appId() && appSecret());
// Which settings the server can see. Only yes or no, never what they hold.
const keysFound = () => ({
  META_APP_ID: /^\d{8,20}$/.test(appId()) ? "ok" : appId() ? "wrong" : "missing",
  META_APP_SECRET: /^[a-f0-9]{32}$/i.test(appSecret()) ? "ok" : appSecret() ? "wrong" : "missing",
  BANK_DATA_KEY: (process.env.BANK_DATA_KEY || "").length >= 32 ? "ok" : process.env.BANK_DATA_KEY ? "wrong" : "missing"
});
const returnUrl = () => `${frontendUrl().replace(/\/$/, "")}/admin/connect`;

// `unclear` means Meta may have done it anyway; `retry` means trying again can help.
async function graph(path, { method = "GET", token, params = {} } = {}) {
  const fields = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined) fields.append(name, typeof value === "object" ? JSON.stringify(value) : String(value));
  }
  if (token) {
    fields.append("access_token", token);
    fields.append("appsecret_proof", crypto.createHmac("sha256", appSecret()).update(token).digest("hex"));
  }
  const query = method === "GET" ? `?${fields}` : "";
  let response;
  let data;
  try {
    response = await fetch(`${GRAPH}/${path}${query}`, { method, body: query ? undefined : fields, signal: AbortSignal.timeout(60000) });
    data = await response.json();
  } catch {
    throw Object.assign(new Error("Instagram and Facebook did not answer."), { status: 502, unclear: true, retry: true });
  }
  if (response.ok && !data.error) return data;

  const problem = data.error || {};
  console.error("Meta:", method, path.replace(/\d{6,}/g, "#"), response.status, problem.code, problem.error_subcode, problem.message);
  if (problem.code === 190) await SocialAccount.updateOne({ key: "main" }, { problem: "Facebook has ended this connection. Please connect again." });
  throw Object.assign(new Error(text(problem.error_user_msg || problem.message || "Instagram and Facebook could not do this.", 400)), {
    status: 502,
    code: problem.code,
    unclear: response.status >= 500,
    retry: response.status >= 500 || problem.is_transient === true || [1, 2, 4, 17, 32, 341, 368, 613].includes(problem.code)
  });
}

// The address of Facebook's own sign-in page, where the admin gives permission.
async function startConnect({ ads }) {
  if (!appReady()) fail(503, "The Meta app is not set up yet. Follow the steps on this page first.");
  seal("check"); // stops here, before going to Facebook, if keys cannot be kept safely
  const connectState = crypto.randomBytes(24).toString("hex");
  await SocialAccount.updateOne({ key: "main" }, { connectState, connectUntil: new Date(Date.now() + 15 * 60 * 1000), connectAds: Boolean(ads) }, { upsert: true });
  const config = clean(process.env.META_LOGIN_CONFIG_ID);
  const query = new URLSearchParams({
    client_id: appId(),
    redirect_uri: returnUrl(),
    state: connectState,
    response_type: "code",
    ...(config ? { config_id: config } : { scope: [...POSTING, ...(ads ? ADS : [])].join(","), auth_type: "rerequest" })
  });
  return { url: `https://www.facebook.com/${VERSION}/dialog/oauth?${query}` };
}

async function finishConnect({ code, state }) {
  const wanted = text(state, 100);
  // Used up at once, so a link cannot be used twice.
  const begun = wanted && (await SocialAccount.findOneAndUpdate({ key: "main", connectState: wanted, connectUntil: { $gt: new Date() } }, { connectState: "", connectUntil: null }).select("+connectAds"));
  if (!begun || !code) fail(400, "This sign-in has run out. Please press Connect again.");

  const app = { client_id: appId(), client_secret: appSecret() };
  const short = await graph("oauth/access_token", { params: { ...app, redirect_uri: returnUrl(), code: text(code, 2000) } });
  const long = await graph("oauth/access_token", { params: { ...app, grant_type: "fb_exchange_token", fb_exchange_token: short.access_token } });
  const token = long.access_token;

  const permissions = (await graph("me/permissions", { token })).data.filter((item) => item.status === "granted").map((item) => item.permission);
  const found = (await graph("me/accounts", { token, params: { fields: "id,name,access_token,instagram_business_account{id,username}", limit: 100 } })).data || [];
  if (!found.length) fail(400, "Facebook did not share any Page. Connect again, and choose your Sahanvi Page when Facebook asks.");

  const pages = found.map((page) => ({ id: page.id, name: page.name, instagramId: page.instagram_business_account?.id || "", instagramName: page.instagram_business_account?.username || "" }));
  const page = pages.find((item) => item.id === begun.pageId) || pages.find((item) => item.instagramId) || pages[0];
  const account = {
    userToken: seal(token),
    userTokenUntil: long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : null,
    permissions,
    pages,
    ...pageFields(page, found.find((item) => item.id === page.id).access_token),
    connectedAt: new Date(),
    problem: ""
  };
  if (permissions.includes("ads_management")) {
    const list = (await graph("me/adaccounts", { token, params: { fields: "id,name,currency", limit: 100 } })).data || [];
    account.adAccounts = list.map(({ id, name, currency }) => ({ id, name, currency }));
    account.adAccountId = (list.find((item) => item.id === begun.adAccountId) || list.find((item) => item.currency === "INR"))?.id || "";
  }
  if (page.id !== begun.pageId) account.leadFormId = "";
  await SocialAccount.updateOne({ key: "main" }, account);
  return status();
}

const pageFields = (page, token) => ({ pageId: page.id, pageName: page.name, instagramId: page.instagramId, instagramName: page.instagramName, pageToken: seal(token) });

// When the admin has more than one Page or ad account.
async function choose({ pageId, adAccountId }) {
  const account = await connected();
  const change = {};
  if (pageId && pageId !== account.pageId) {
    const page = account.pages.find((item) => item.id === pageId);
    if (!page) fail(400, "Please choose a Page from the list.");
    const { access_token: token } = await graph(page.id, { token: account.user, params: { fields: "access_token" } });
    Object.assign(change, pageFields(page, token), { leadFormId: "" });
  }
  if (adAccountId) {
    if (!account.adAccounts.some((item) => item.id === adAccountId)) fail(400, "Please choose an ad account from the list.");
    change.adAccountId = adAccountId;
  }
  await SocialAccount.updateOne({ key: "main" }, change);
  return status();
}

// With the keys opened, as `user` and `page`. Fails when nothing is connected.
async function connected() {
  const account = await SocialAccount.findOne({ key: "main" }).select(SECRETS).lean();
  if (!account?.pageToken || !appReady()) fail(409, "Please connect Instagram and Facebook first.");
  return { ...account, user: open(account.userToken), page: open(account.pageToken) };
}

const isConnected = async () => appReady() && Boolean(await SocialAccount.exists({ key: "main", pageToken: { $gt: "" } }));

async function disconnect() {
  const account = await connected().catch(() => null);
  // Takes the permission back at Facebook too, when it still answers.
  if (account) await graph("me/permissions", { method: "DELETE", token: account.user }).catch(() => {});
  await SocialAccount.deleteOne({ key: "main" });
}

async function status() {
  const account = await SocialAccount.findOne({ key: "main" }).select("+pageToken").lean();
  const on = Boolean(account?.pageToken) && appReady();
  const base = { appReady: appReady(), keys: keysFound(), returnUrl: returnUrl(), connected: on };
  if (!on) return base;
  const { pages, pageId, pageName, instagramId, instagramName, adAccounts, adAccountId, userTokenUntil, problem, permissions } = account;
  return {
    ...base, pages, pageId, pageName, instagramId, instagramName, adAccounts, adAccountId, userTokenUntil, problem,
    adsReady: permissions.includes("ads_management") && Boolean(adAccountId),
    missing: POSTING.filter((name) => name !== "business_management" && !permissions.includes(name))
  };
}

module.exports = { graph, startConnect, finishConnect, choose, connected, isConnected, disconnect, status };
