<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DevelopmentPlaceholder from '@/components/common/DevelopmentPlaceholder.vue'
import { placeholderPages } from '@/config/navigation'

const route = useRoute()

const pageContent = computed(() => {
  const routeName = typeof route.name === 'string' ? route.name : ''
  return placeholderPages[routeName] ?? placeholderPages.data
})
</script>

<template>
  <DevelopmentPlaceholder v-if="pageContent" :content="pageContent" />
</template>
