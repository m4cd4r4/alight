// The helper runs curl on the VPS with -w '\n%{http_code}', so the reply it gets
// back over ssh is "<body>\n<status>". Status 0 means curl printed no status.
export function parseReply(stdout) {
  const nl = stdout.lastIndexOf("\n");
  if (nl < 0) return { status: 0, body: stdout };
  const status = Number(stdout.slice(nl + 1).trim());
  return { status: Number.isInteger(status) ? status : 0, body: stdout.slice(0, nl) };
}
