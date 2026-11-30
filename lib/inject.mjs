/**
 * Cordis service dependencies, shared by both halves.
 * `web` is declared because search/probe use ctx.web; a host without it
 * still mounts the panel and reports web-unavailable.
 */
export const TOOL_INJECT = ["tools", "web"];
export const REMOTE_INJECT = ["agents", "workingDirectory", "typert", "web"];
