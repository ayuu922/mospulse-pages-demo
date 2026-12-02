import type { Component } from 'vue'

export interface NavigationItem {
  label: string
  description: string
  path: string
  routeName: string
  icon: Component
}

export interface PlaceholderPageContent {
  title: string
  eyebrow: string
  description: string
  features: string[]
  icon: Component
}
