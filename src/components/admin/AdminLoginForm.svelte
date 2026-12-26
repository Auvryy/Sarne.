<script lang="ts">
  interface Props {
    configured: boolean;
    nextUrl?: string;
  }

  let { configured, nextUrl = '/admin' }: Props = $props();

  let username = $state('');
  let password = $state('');
  let error = $state('');
  let loading = $state(false);
  let showPassword = $state(false);

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!configured || loading) return;
    error = '';
    loading = true;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        error = data.error || 'Unable to sign in.';
        return;
      }

      const safeNext = nextUrl.startsWith('/admin') && !nextUrl.startsWith('//') ? nextUrl : '/admin';
      window.location.href = safeNext;
    } catch {
      error = 'Network error. Please try again.';
    } finally {
      loading = false;
    }
  }
</script>

{#if !configured}
  <div class="rounded-2xl border border-[#E7E5E4] bg-[#FCF8F0] p-6 text-left">
    <p class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">
      Setup required
    </p>
    <p class="mt-2 font-serif text-[22px] text-[#18181B]">
      Configure your owner credentials first.
    </p>
    <p class="mt-2 text-[14px] leading-relaxed text-[#52525B]">
      No default password is ever shipped. Run the setup helper in your terminal to generate a
      salted <code class="px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#E7E5E4] text-[12px]">scrypt</code> password hash and session secret inside your gitignored <code class="px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#E7E5E4] text-[12px]">.env</code>:
    </p>
    <pre class="mt-4 p-3.5 rounded-xl bg-[#18181B] text-[#FDFDFC] text-[13px] overflow-x-auto"><code>npm run admin:setup</code></pre>
    <p class="mt-3 text-[13px] text-[#68686E]">
      Restart the server after setup completes, then refresh this page to sign in.
    </p>
  </div>
{:else}
  <form onsubmit={handleSubmit} class="space-y-5">
    <div>
      <label for="admin-username" class="block text-[13px] font-medium text-[#18181B] mb-1.5">
        Username
      </label>
      <input
        id="admin-username"
        name="username"
        type="text"
        autocomplete="username"
        required
        bind:value={username}
        placeholder="sarne"
        class="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E7E5E4] text-[15px] text-[#18181B] placeholder:text-[#68686E]/70 focus:outline-none focus:border-[#18181B] transition-colors"
      />
    </div>

    <div>
      <div class="flex items-center justify-between mb-1.5">
        <label for="admin-password" class="block text-[13px] font-medium text-[#18181B]">
          Password
        </label>
        <button
          type="button"
          onclick={() => (showPassword = !showPassword)}
          class="text-[12px] text-[#68686E] hover:text-[#18181B] cursor-pointer"
        >
          {showPassword ? 'Hide' : 'Show'}
        </button>
      </div>
      <input
        id="admin-password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        autocomplete="current-password"
        required
        bind:value={password}
        placeholder="••••••••••••"
        class="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E7E5E4] text-[15px] text-[#18181B] placeholder:text-[#68686E]/70 focus:outline-none focus:border-[#18181B] transition-colors"
      />
    </div>

    {#if error}
      <div role="alert" class="rounded-xl border border-[#C5543E]/35 bg-[#C5543E]/6 px-3.5 py-2.5 text-[13px] text-[#8F3524]">
        {error}
      </div>
    {/if}

    <button
      type="submit"
      disabled={loading}
      class="w-full h-11 rounded-full bg-[#18181B] text-[#FDFDFC] text-[14px] font-medium hover:opacity-88 transition-opacity cursor-pointer disabled:opacity-60"
    >
      {loading ? 'Signing in...' : 'Sign in to Studio'}
    </button>
  </form>
{/if}
