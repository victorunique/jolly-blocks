export type SwInboundMessage =
  | { readonly type: 'PROBE'; readonly buildId: string }
  | { readonly type: 'ACTIVATE'; readonly buildId: string }
  | { readonly type: 'REPORT_BUILD'; readonly buildId: string };

export type SwProbeReply = {
  readonly type: 'PROBE_RESULT';
  readonly buildId: string;
  readonly ready: boolean;
  readonly missing: readonly string[];
};
