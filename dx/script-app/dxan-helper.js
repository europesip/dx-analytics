// SPDX-License-Identifier: MIT
// Copyright (c) 2026 EuropeSIP Communications, S.L.
// DX Analytics, by EUROPESIP - helper for HCL DX Script Applications (React, Vue, Angular or plain JS).
// Route changes through history.pushState are measured automatically. Use this helper when the application changes
// its view WITHOUT changing the URL, or to send its own events. Safe when DX Analytics is not on the page.
export function dxanPage(context) {
  if (window.DXAnalytics) window.DXAnalytics.page(context);
}
export function dxanTrack(name, params) {
  return window.DXAnalytics ? window.DXAnalytics.track(name, params) : null;
}
export function dxanContext(context) {
  if (window.DXAnalytics) window.DXAnalytics.setContext(context);
}
// Example (React Router v6):
//   const location = useLocation();
//   useEffect(() => { dxanContext({ pageType: 'app', pageTitle: document.title }); }, [location]);
// Example (search inside the application, with the number of results):
//   dxanTrack('search', { search_term: term, results_count: results.length });
// Never pass form values, e-mails or names: DX Analytics removes e-mails and long numbers, but does not know your data.
