export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/demo/tesla') {
      url.pathname = '/demo/tesla/';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname.startsWith('/demo/tesla/')) {
      const stripped = new URL(request.url);
      stripped.pathname = url.pathname.slice('/demo/tesla'.length) || '/';
      return env.ASSETS.fetch(new Request(stripped, request));
    }
    return env.ASSETS.fetch(request);
  },
};
