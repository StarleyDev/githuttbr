/**
 * A push the host refused for who wrote the commits, not for the credential:
 * the commits carry an e-mail the host will not take from this account.
 * GitLab's push rules ("Author 'x' is not a member of team", "Committer's
 * email … does not match"), GitHub's private-e-mail block (GH007), a pre-receive
 * hook checking the author. Rewriting the unpushed commits' author fixes it;
 * a new token does not.
 */
const AUTHOR_REJECTIONS: readonly RegExp[] = [
  /author '?[^'\n]*'? is not a member of/i,
  // GitLab's "Reject unverified users": the committer's e-mail is not one of the account's.
  /you cannot push commits for '[^'\n]*'/i,
  /committer email is one of your own verified emails/i,
  /committer'?s? email .* does not match/i,
  /author'?s? email .* (does not match|is not verified|not allowed)/i,
  /\bGH007\b/,
  /push would publish a private email/i,
  /(author|committer) .*(is not verified|not verified)/i
]

export function isAuthorRejectedPush(message: string): boolean {
  return AUTHOR_REJECTIONS.some((re) => re.test(message))
}
