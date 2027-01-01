// These routes duplicated the Backend API without its access checks, and some
// returned customer details to anyone. The website uses only the Backend API.
export function retired() {
  return Response.json({ message: "This address is no longer in use." }, { status: 410 });
}
