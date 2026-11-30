import { net, protocol } from 'electron';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

export function registerLocalAssetScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'local-asset',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        bypassCSP: true,
        stream: true
      }
    }
  ]);
}

export function registerLocalAssetHandler(): void {
  protocol.handle('local-asset', async (request) => {
    try {
      const parsed = new URL(request.url);
      const encodedPath = parsed.pathname.replace(/^\/+/, '');
      const decodedPath = decodeURIComponent(encodedPath);
      const resolvedPath = path.resolve(decodedPath);

      if (!fs.existsSync(resolvedPath)) {
        return new Response('Not Found', { status: 404 });
      }

      const stat = await fs.promises.stat(resolvedPath);
      if (!stat.isFile()) {
        return new Response('Forbidden', { status: 403 });
      }

      const fileUrl = pathToFileURL(resolvedPath).toString();
      return net.fetch(fileUrl);
    } catch (err) {
      console.error('[local-asset protocol error]', err);
      return new Response('Internal Error', { status: 500 });
    }
  });
}
