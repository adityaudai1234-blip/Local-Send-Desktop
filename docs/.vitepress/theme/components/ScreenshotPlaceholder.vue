<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string;
    routeLabel: string;
    filename: string;
    dimensions?: string;
    caption: string;
    highlights?: string[];
  }>(),
  {
    highlights: () => [],
  }
);
</script>

<template>
  <figure class="bd-screenshot-card">
    <div class="bd-screenshot-chrome">
      <div class="bd-screenshot-dots" aria-hidden="true">
        <span></span>
        <span></span>
        <span></span>
      </div>
      <span class="bd-screenshot-route">{{ routeLabel }}</span>
      <span class="bd-screenshot-badge">Pending Capture</span>
    </div>

    <div class="bd-screenshot-body">
      <div class="bd-screenshot-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M21 15l-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18" />
        </svg>
      </div>
      <h4>{{ title }}</h4>
      <p>{{ caption }}</p>

      <div class="bd-screenshot-meta">
        <span><strong>Target file:</strong> <code>docs/public/screenshots/{{ filename }}</code></span>
        <span v-if="dimensions"><strong>Recommended size:</strong> <code>{{ dimensions }}</code></span>
      </div>

      <ul v-if="props.highlights.length" class="bd-screenshot-list">
        <li v-for="item in props.highlights" :key="item">{{ item }}</li>
      </ul>
    </div>
  </figure>
</template>
