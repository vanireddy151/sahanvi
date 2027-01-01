// The company that makes the try-on pictures: https://docs.fashn.ai
const PROMPT =
  "The person is wearing this exact saree, draped in the classic Indian nivi style with neat pleats and the pallu over the left shoulder, and a modest matching blouse. Keep the saree's colours, border and motifs. Keep the person's face, skin tone, hair, body shape, pose and background unchanged.";

const messages = {
  ContentModerationError: "This photo could not be used. Please choose a clear, fully clothed photo of yourself.",
  ImageLoadError: "This photo could not be opened. Please try another one.",
  InputValidationError: "This photo could not be used. Please try another one.",
  PoseError: "We could not see you clearly. Please use a photo showing you from head to knees, facing the camera."
};

async function fashn(method, path, body) {
  const response = await fetch(`https://api.fashn.ai/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.FASHN_API_KEY}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30000)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(`FASHN ${response.status}: ${data?.message || data?.error || "no reply"}`);
  return data;
}

async function startPicture(personPhoto, sareePhoto) {
  const { id } = await fashn("POST", "/run", {
    model_name: "tryon-max",
    inputs: {
      model_image: `data:${personPhoto.mimetype};base64,${personPhoto.buffer.toString("base64")}`,
      product_image: sareePhoto,
      prompt: PROMPT,
      resolution: "1k",
      // 1 credit a picture. "quality" costs 2, more than a pack of five earns.
      generation_mode: "balanced",
      output_format: "jpeg",
      return_base64: true
    }
  });
  if (!id) throw new Error("FASHN gave no job id");
  return id;
}

// Returns { image }, { expired }, { problem } or {} while it is still working.
async function checkPicture(jobId) {
  const { status, output, error } = await fashn("GET", `/status/${encodeURIComponent(jobId)}`);
  if (status === "failed") {
    console.error("Try-on failed:", error?.name, error?.message);
    return { problem: messages[error?.name] || "The picture could not be made. Please try again." };
  }
  if (status !== "completed") return {};
  const image = Array.isArray(output) ? output[0] : output;
  return String(image).startsWith("data:image/") ? { image } : { expired: true };
}

module.exports = { startPicture, checkPicture };
