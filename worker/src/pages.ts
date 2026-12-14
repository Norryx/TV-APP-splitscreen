const STYLE = `
  body { margin: 0; padding: 32px 24px; background: #000; color: #fff;
         font: 18px/1.5 system-ui, sans-serif; text-align: center; }
  .code { font-size: 44px; font-weight: 700; letter-spacing: 6px; margin: 16px 0; }
  a { display: inline-block; margin-top: 16px; padding: 16px 32px; border-radius: 999px;
      background: #1ed760; color: #000; font-weight: 700; text-decoration: none; }
  p.muted { color: #c8c8d0; }
  input[type=text] { box-sizing: border-box; width: 100%; max-width: 420px; padding: 14px;
      font-size: 16px; border: 0; border-radius: 8px; }
  button { display: block; margin: 16px auto 0; padding: 16px 32px; border: 0;
      border-radius: 999px; background: #1ed760; color: #000; font: 700 18px system-ui, sans-serif; }
`;

/** Body must be built from constants or validated values only; it is not escaped. */
export function page(title: string, body: string, status = 200): Response {
  return new Response(
    `<!doctype html><html lang="cs"><head><meta charset="utf-8">` +
      `<meta name="viewport" content="width=device-width, initial-scale=1">` +
      `<title>${title}</title><style>${STYLE}</style></head>` +
      `<body><h1>${title}</h1>${body}</body></html>`,
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'",
      },
    },
  );
}
