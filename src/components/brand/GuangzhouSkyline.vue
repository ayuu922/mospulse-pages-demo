<script setup lang="ts">
import { useId } from 'vue'

const fadeMaskId = `guangzhou-skyline-${useId().replaceAll(':', '')}`
</script>

<template>
  <svg
    class="guangzhou-skyline"
    viewBox="0 0 196 132"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <defs>
      <linearGradient :id="`${fadeMaskId}-fade`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="white" />
        <stop offset="0.78" stop-color="white" />
        <stop offset="1" stop-color="black" stop-opacity="0" />
      </linearGradient>
      <mask :id="fadeMaskId">
        <rect width="196" height="132" :fill="`url(#${fadeMaskId}-fade)`" />
      </mask>
    </defs>

    <g :mask="`url(#${fadeMaskId})`" fill="currentColor" stroke="currentColor">
      <path
        d="M3 107C17 102 28 105 40 101C53 97 63 100 76 105C91 111 106 109 120 103C136 96 151 99 164 103C174 106 184 105 193 101V129H3V107Z"
        stroke="none"
        opacity="0.22"
      />

      <g stroke="none" opacity="0.62">
        <path d="M9 77H24V110H9V77ZM12 72H21L24 77H9L12 72Z" />
        <path d="M26 63H38V110H26V63ZM29 58H35L38 63H26L29 58Z" />
        <path d="M40 82H53V110H40V82ZM43 77H50L53 82H40L43 77Z" />
        <path d="M55 70H68V110H55V70L61.5 64L68 70Z" />
        <path d="M119 73H133V110H119V73ZM122 68H130L133 73H119L122 68Z" />
        <path d="M166 80H187V110H166V80ZM169 74H184L187 80H166L169 74Z" />
      </g>

      <g stroke-width="1" opacity="0.55">
        <path d="M13 84H20M13 91H20M13 98H20M30 70H35M30 78H35M30 86H35" />
        <path d="M44 89H50M58 78H65M58 86H65M123 81H130M123 89H130M171 87H182M171 95H182" />
      </g>

      <g class="canton-tower" stroke-linecap="round" stroke-linejoin="round">
        <path
          d="M84 109C87 95 90 82 89 68C88 54 84 42 88 30H99C103 42 99 54 98 68C97 82 100 95 103 109H84Z"
          fill="currentColor"
          stroke="none"
          opacity="0.16"
        />
        <path d="M84 109C87 94 90 82 89 68C88 53 85 43 88 30M103 109C100 94 97 82 98 68C99 53 102 43 99 30" />
        <path d="M88 30L94 19L99 30M94 19V4" />
        <path d="M87 35H100M88 52H99M89 70H98M87 91H101M83 109H104" />
        <path d="M88 32L99 51M87 50L98 70M89 69L99 90M87 89L102 108" opacity="0.7" />
        <path d="M99 32L88 51M100 50L89 70M98 69L87 90M100 89L85 108" opacity="0.7" />
        <ellipse cx="93.5" cy="29.5" rx="6.5" ry="2.3" fill="currentColor" stroke="none" opacity="0.58" />
      </g>

      <g class="lingnan-pagoda" stroke-linecap="round" stroke-linejoin="round">
        <path d="M143 109H163M146 102H160V109H146V102Z" fill="currentColor" opacity="0.36" />
        <path d="M144 101L153 96L162 101H144ZM146 94L153 89L160 94H146ZM148 87L153 82L158 87H148Z" fill="currentColor" stroke="none" />
        <path d="M147 101V94M159 101V94M149 94V87M157 94V87M151 87V81M155 87V81" />
        <path d="M142 101H164M144 94H162M146 87H160M150 80H156M153 80V75" />
      </g>

      <g class="foreground-bridge" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 116C34 108 57 109 82 116C109 123 139 121 191 109" stroke-width="1.5" />
        <path d="M5 120C35 113 58 114 82 121C109 128 143 126 191 114" opacity="0.55" />
        <path d="M72 117L77 102L82 118M77 102V96M110 122L116 104L122 121M116 104V98" stroke-width="1.2" />
        <path d="M77 101L56 113M77 101L67 115M77 101L86 117M77 101L97 119" opacity="0.72" />
        <path d="M116 103L97 119M116 103L107 121M116 103L126 120M116 103L138 119" opacity="0.72" />
      </g>

      <path d="M2 126C34 121 55 124 82 128C110 132 143 129 194 121" opacity="0.38" />
      <path d="M16 130C42 126 66 129 91 131M124 130C147 128 169 125 190 124" opacity="0.24" />
    </g>
  </svg>
</template>

<style scoped>
.guangzhou-skyline {
  display: block;
  width: 100%;
  height: auto;
  color: var(--color-primary);
  opacity: 0.34;
  pointer-events: none;
  user-select: none;
}
</style>
