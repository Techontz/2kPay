<?php

namespace App\Http\Controllers\Dashboard;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Onboarding;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    public function register(Request $r, Onboarding $onboarding): JsonResponse
    {
        $data = $r->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', Password::min(10)->letters()->numbers()],
            'organization' => ['sometimes', 'nullable', 'string', 'max:120'],
            'account_type' => ['sometimes', 'in:individual,company'],
            'device_name' => ['sometimes', 'string', 'max:80'],
        ]);

        [$user, $org] = DB::transaction(function () use ($data, $onboarding) {
            $user = User::create(['name' => $data['name'], 'email' => strtolower($data['email']), 'password' => $data['password']]);
            $org = $onboarding->registerOrganization($user, $data['organization'] ?? "{$data['name']}'s workspace", $data['account_type'] ?? 'individual');

            return [$user, $org];
        });

        return response()->json([
            'token' => $user->createToken($data['device_name'] ?? 'web')->plainTextToken,
            'user' => $this->presentUser($user),
        ], 201);
    }

    public function login(Request $r): array
    {
        $data = $r->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['sometimes', 'string', 'max:80'],
        ]);
        $user = User::where('email', strtolower($data['email']))->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ApiException::auth('Email or password is incorrect.', 'invalid_credentials');
        }

        return ['token' => $user->createToken($data['device_name'] ?? 'web')->plainTextToken, 'user' => $this->presentUser($user)];
    }

    public function me(Request $r): array
    {
        return ['user' => $this->presentUser($r->user())];
    }

    public function logout(Request $r): array
    {
        $r->user()->currentAccessToken()?->delete();

        return ['ok' => true];
    }

    private function presentUser(User $u): array
    {
        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'is_staff' => (bool) $u->is_staff,
            'organizations' => $u->organizations()->get()->map(fn ($o) => [
                'id' => $o->id, 'name' => $o->name, 'type' => $o->type, 'role' => $o->pivot->role,
                'verification_status' => $o->verification_status,
            ]),
        ];
    }
}
