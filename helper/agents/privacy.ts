/**
 * What every Claude the helper starts is told by default: no telemetry, error
 * reports, surveys, self-updates or other traffic a run doesn't need. A value
 * the caller's own environment already sets wins.
 */
export const PRIVACY_ENV: Readonly<Record<string, string>> = {
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  DISABLE_TELEMETRY: "1",
  DISABLE_ERROR_REPORTING: "1",
  DISABLE_AUTOUPDATER: "1",
  CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY: "1",
};

export const withPrivacy = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv => ({ ...PRIVACY_ENV, ...env });
