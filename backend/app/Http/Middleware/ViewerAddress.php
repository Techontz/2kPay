<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Behind CloudFront → load balancer (→ Next.js proxy), REMOTE_ADDR is a proxy and X-Forwarded-For can be
 * spoofed by the client. CloudFront adds CloudFront-Viewer-Address ("ip:port") itself, and the load balancer only
 * accepts traffic that carries CloudFront's secret origin header, so on AWS that header is the real visitor IP.
 * On a single server, Caddy sets X-Viewer-Address the same way (TWOK_VIEWER_HEADER), overwriting anything the client sent.
 * Used for rate limits and API-key IP allowlists. Off unless TWOK_BEHIND_CLOUDFRONT=true.
 */
class ViewerAddress
{
    public function handle(Request $request, Closure $next): Response
    {
        if (config('twok.behind_cloudfront') && ($v = $request->headers->get((string) config('twok.viewer_header')))) {
            // IPv4 "1.2.3.4:5678" or IPv6 "2001:db8::1:5678": the port is always after the last colon.
            $ip = substr($v, 0, (int) strrpos($v, ':'));
            if (filter_var($ip, FILTER_VALIDATE_IP)) {
                $request->server->set('REMOTE_ADDR', $ip);
                $request->headers->remove('X-Forwarded-For');
            }
        }

        return $next($request);
    }
}
