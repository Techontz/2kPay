<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ViewerAddressTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Route::get('/__ip', fn (\Illuminate\Http\Request $r) => ['ip' => $r->ip()]);
    }

    public function test_cloudfront_viewer_address_is_used_only_when_enabled(): void
    {
        $h = ['CloudFront-Viewer-Address' => '41.59.10.20:51234', 'X-Forwarded-For' => '6.6.6.6'];
        config(['twok.behind_cloudfront' => false]);
        $this->getJson('/__ip', $h)->assertJsonPath('ip', '127.0.0.1');

        config(['twok.behind_cloudfront' => true]);
        $this->getJson('/__ip', $h)->assertJsonPath('ip', '41.59.10.20');
        $this->getJson('/__ip', ['CloudFront-Viewer-Address' => '2c0f:fe38:2::1:443'])->assertJsonPath('ip', '2c0f:fe38:2::1');
        $this->getJson('/__ip', ['CloudFront-Viewer-Address' => 'garbage'])->assertJsonPath('ip', '127.0.0.1');
    }
}
