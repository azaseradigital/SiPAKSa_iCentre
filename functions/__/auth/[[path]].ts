interface Env {}

export const onRequest: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const targetUrl = new URL(`https://sipaksa-icentre-874ee.firebaseapp.com${url.pathname}${url.search}`);

  const reqHeaders = new Headers(context.request.headers);
  reqHeaders.set('Host', 'sipaksa-icentre-874ee.firebaseapp.com');

  const newRequest = new Request(targetUrl.toString(), {
    method: context.request.method,
    headers: reqHeaders,
    body: context.request.body,
    redirect: 'follow',
  });

  const response = await fetch(newRequest);
  const resHeaders = new Headers(response.headers);
  resHeaders.set('Access-Control-Allow-Origin', '*');
  resHeaders.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: resHeaders,
  });
};
