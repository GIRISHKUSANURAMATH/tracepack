# Privacy

Record only pages you have permission to test. Use a dedicated profile with dummy data. Recording starts explicitly and shows REC. Switching tabs does not stop recording. Stop before switching tasks. Closing the recorded tab ends capture.

- Password and other field change events carry a category only. The event collector does not read field values. It compares the page URL in memory to detect route changes. The portable event log excludes URLs, request and response bodies, cookies, headers, console arguments, page text, selector strings and keystrokes.
- The active origin is held in browser session storage while recording. IndexedDB stores sessions until deleted or browser storage is cleared. Local pixels are unencrypted and may contain credentials or personal information. Skip screenshots on sensitive pages. Stop capture and delete recordings under Sessions when finished.
- Layouts, times, status codes, event order and identifiers can still disclose information. Review the sanitized preview before exporting. Settings exclusions persist in the current viewer and apply to ZIP and dashboard report generation. Excluding Screenshot removes geometry too. The raw local recording is unchanged.
- No analytics or remote storage. Live replay loads the user-specified test page. Treat downloaded ZIPs, reports, test profiles and manually shared screenshots as private. Deleting a session does not delete downloaded copies.
