/** Passes every request to the CampusOrbit Worker unchanged, so it still sees the page's own address. */
export default {
  fetch: (request, env) => env.APP.fetch(request),
};
