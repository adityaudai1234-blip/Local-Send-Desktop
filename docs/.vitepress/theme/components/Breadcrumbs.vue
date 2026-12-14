<script setup lang="ts">
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';

const { page, frontmatter } = useData();

interface Crumb {
  label: string;
  href?: string;
}

const SECTION_MAP: Record<string, { label: string; firstPage: string }> = {
  overview: { label: 'Overview', firstPage: '/overview/introduction' },
  'getting-started': { label: 'Getting Started', firstPage: '/getting-started/requirements' },
  'user-guide': { label: 'User Guide', firstPage: '/user-guide/interface' },
  security: { label: 'Security', firstPage: '/security/overview' },
  troubleshooting: { label: 'Troubleshooting', firstPage: '/troubleshooting/' },
  'developer-guide': { label: 'Developer Guide', firstPage: '/developer-guide/architecture' },
};

const crumbs = computed<Crumb[]>(() => {
  const rel = page.value.relativePath || '';
  if (!rel || rel === 'index.md' || frontmatter.value.layout === 'home') {
    return [];
  }

  const parts = rel.replace(/\.md$/, '').split('/');
  const list: Crumb[] = [{ label: 'Docs', href: withBase('/') }];

  if (parts.length > 1) {
    const sectionKey = parts[0];
    const section = SECTION_MAP[sectionKey];
    if (section) {
      list.push({ label: section.label, href: withBase(section.firstPage) });
    }
  }

  list.push({ label: page.value.title || parts[parts.length - 1] });
  return list;
});
</script>

<template>
  <nav v-if="crumbs.length > 0" class="bd-breadcrumbs" aria-label="Breadcrumb">
    <ol>
      <li v-for="(crumb, index) in crumbs" :key="crumb.label">
        <a v-if="crumb.href && index < crumbs.length - 1" :href="crumb.href">
          {{ crumb.label }}
        </a>
        <span v-else class="bd-breadcrumb-current" aria-current="page">
          {{ crumb.label }}
        </span>
        <span v-if="index < crumbs.length - 1" class="bd-breadcrumb-sep" aria-hidden="true">/</span>
      </li>
    </ol>
  </nav>
</template>
