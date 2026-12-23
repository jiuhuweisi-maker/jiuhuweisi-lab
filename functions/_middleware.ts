// Cloudflare Pages Middleware: 将 www.jiuhuweisi.com 永久 301 跳转至 https://jiuhuweisi.com
export const onRequest = async (context: {
  request: Request;
  next: () => Promise<Response>;
}) => {
  const url = new URL(context.request.url);
  if (url.hostname === 'www.jiuhuweisi.com') {
    url.hostname = 'jiuhuweisi.com';
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
};
