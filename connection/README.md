# Private IELTS Studio connection probe

Run `cd connection && node build.cjs` with Node 24 to validate the worker and the five web assets. The build is for local verification. For private Sites hosting, retain the managed project identity, omit the static setting and declare the mcp capability. Use only behind Sites' authenticated ingress. The test deployment strips the original seed schedule and preserves the test banner.

Only authenticated connection status and a non-persistent numeric preview are implemented. No user content, tokens, storage or mutation endpoints. Mock identity in local verification is not a live account test.
