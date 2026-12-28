<script lang="ts">
  import { BRAND_MARK_PATH, BRAND_MARK_VIEWBOX } from '../lib/brandMark';

  interface Props {
    size?: number;
    class?: string;
  }

  let { size = 24, class: className = '' }: Props = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox={BRAND_MARK_VIEWBOX}
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
  class={className}
  aria-hidden="true"
>
  <path d={BRAND_MARK_PATH} fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" />
</svg>
