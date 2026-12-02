<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleCheck, DataAnalysis, LocationInformation, User } from '@element-plus/icons-vue'
import loginHeroImage from '@/assets/login-hero.png'
import brandMark from '@/assets/mospulse-mark.png'
import { AuthRequestError, httpAuth } from '@/auth/httpAuth'
import { productBrand } from '@/config/brand'
import { getSafeRedirect } from '@/router/authGuard'

const router = useRouter()
const route = useRoute()

const username = ref('')
const password = ref('')
const passwordVisible = ref(false)
const isSubmitting = ref(false)
const errorMessage = ref('')

const capabilities = [
  { label: '风险变化研判', icon: DataAnalysis },
  { label: '热点空间识别', icon: LocationInformation },
  { label: '重点对象暴露分析', icon: User },
  { label: '防控建议辅助', icon: CircleCheck },
] as const

async function onSubmit() {
  if (isSubmitting.value) return

  isSubmitting.value = true
  errorMessage.value = ''

  try {
    await httpAuth.login(username.value, password.value)
  } catch (cause) {
    errorMessage.value = cause instanceof AuthRequestError
      ? cause.message
      : '登录服务不可用，请稍后重试。'
    return
  } finally {
    isSubmitting.value = false
  }

  try {
    await router.replace(getSafeRedirect(route.query.redirect))
  } catch {
    errorMessage.value = '登录后无法打开目标页面，请稍后重试。'
  }
}

function togglePasswordVisibility() {
  passwordVisible.value = !passwordVisible.value
}
</script>

<template>
  <div class="login-page">
    <header class="login-page__brand-bar">
      <div
        class="login-page__brand-lockup"
        :aria-label="`${productBrand.name} ${productBrand.subtitle}`"
      >
        <img
          class="login-page__brand-mark"
          data-brand-mark
          :src="brandMark"
          alt=""
          aria-hidden="true"
        />
        <span class="login-page__brand-text">
          <strong data-brand-name>{{ productBrand.name }}</strong>
          <span data-brand-subtitle>{{ productBrand.subtitle }}</span>
        </span>
      </div>
    </header>

    <main class="login-page__main">
      <section class="login-page__welcome" aria-labelledby="login-welcome-title">
        <h1 id="login-welcome-title">洞察蚊媒风险脉动，辅助科学防控。</h1>
        <p class="login-page__description">
          融合蚊媒监测、气象、人口、重点场所和微生境等多源空间数据，识别风险变化、热点聚集与暴露对象，为管理部门提供可解释、可追溯的研判依据和防控建议。
        </p>

        <ul class="login-page__capabilities" aria-label="平台研判能力">
          <li
            v-for="capability in capabilities"
            :key="capability.label"
            class="login-page__capability"
            data-capability-item
          >
            <span class="login-page__capability-icon" aria-hidden="true">
              <component :is="capability.icon" />
            </span>
            <span>{{ capability.label }}</span>
          </li>
        </ul>

        <div class="login-page__illustration" aria-hidden="true">
          <img
            class="login-page__hero-image"
            data-login-hero
            :src="loginHeroImage"
            alt=""
            aria-hidden="true"
          />
        </div>
      </section>

      <div class="login-page__access">
        <section class="login-card" aria-labelledby="login-card-title">
          <div class="login-card__heading">
            <h2 id="login-card-title">登录 MosPulse</h2>
            <p>使用授权账号进入平台</p>
          </div>

          <form
            data-login-form
            class="login-form"
            novalidate
            :aria-busy="isSubmitting"
            @submit.prevent="onSubmit"
          >
            <div class="login-form__field">
              <label for="login-username">用户名</label>
              <input
                id="login-username"
                v-model="username"
                name="username"
                type="text"
                autocomplete="username"
                placeholder="请输入用户名"
                aria-required="true"
              />
            </div>

            <div class="login-form__field">
              <label for="login-password">密码</label>
              <div class="login-form__password-control">
                <input
                  id="login-password"
                  v-model="password"
                  name="password"
                  :type="passwordVisible ? 'text' : 'password'"
                  autocomplete="current-password"
                  placeholder="请输入密码"
                  aria-required="true"
                />
                <button
                  class="login-form__password-toggle"
                  data-password-toggle
                  type="button"
                  :aria-label="passwordVisible ? '隐藏密码' : '显示密码'"
                  :aria-pressed="passwordVisible"
                  @click="togglePasswordVisibility"
                >
                  <span aria-hidden="true">{{ passwordVisible ? '隐藏' : '显示' }}</span>
                </button>
              </div>
            </div>

            <p
              id="login-error"
              data-login-error
              class="login-form__error"
              role="alert"
              aria-live="polite"
            >
              {{ errorMessage }}
            </p>

            <button class="login-form__submit" type="submit" :disabled="isSubmitting">
              {{ isSubmitting ? '正在进入…' : '进入平台' }}
            </button>
          </form>
        </section>

        <p class="login-page__slogan">—— 蚊风而动，智防先行 ——</p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  overflow-x: hidden;
  color: var(--color-text-primary);
  background: #f7fbfa;
}

.login-page__brand-bar {
  display: flex;
  align-items: center;
  min-height: 86px;
  padding: 0 clamp(28px, 4.8vw, 92px);
  border-bottom: 1px solid #dce9e5;
  background: #fff;
}

.login-page__brand-lockup,
.login-page__brand-text {
  display: flex;
  align-items: center;
}

.login-page__brand-lockup {
  gap: 14px;
}

.login-page__brand-mark {
  width: 52px;
  height: 52px;
  object-fit: contain;
}

.login-page__brand-text {
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.2;
}

.login-page__brand-text strong {
  color: var(--color-primary-dark);
  font-size: 24px;
  letter-spacing: -0.01em;
}

.login-page__brand-text span {
  margin-top: 5px;
  color: #536c68;
  font-size: 13px;
}

.login-page__main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(460px, 540px);
  align-items: start;
  gap: clamp(56px, 4.2vw, 80px);
  width: min(1760px, 100%);
  min-height: calc(100vh - 86px);
  margin: 0 auto;
  padding: clamp(68px, 7vh, 88px) clamp(32px, 4vw, 72px) 42px;
}

.login-page__welcome {
  min-width: 0;
}

.login-page__welcome h1 {
  max-width: 1040px;
  color: #075d58;
  font-size: clamp(40px, 2.75vw, 52px);
  line-height: 1.22;
  letter-spacing: -0.035em;
  white-space: nowrap;
}

.login-page__description {
  max-width: 790px;
  margin-top: 18px;
  color: #2f5553;
  font-size: clamp(16px, 1.25vw, 19px);
  line-height: 1.75;
}

.login-page__capabilities {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
  max-width: 820px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}

.login-page__capability {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 0 12px;
  color: #244f4d;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
}

.login-page__capability + .login-page__capability {
  border-left: 1px solid #d6e7e2;
}

.login-page__capability-icon {
  display: grid;
  width: 48px;
  height: 48px;
  place-items: center;
  border-radius: 50%;
  color: #0b8b7e;
  background: #daf4ee;
}

.login-page__capability-icon svg {
  width: 24px;
  height: 24px;
}

.login-page__illustration {
  width: min(820px, 100%);
  height: clamp(300px, 27vw, 446px);
  margin-top: 24px;
  overflow: hidden;
  border-radius: 20px;
}

.login-page__hero-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 66%;
  background: transparent;
}

.login-page__access {
  width: 100%;
  max-width: 540px;
  justify-self: end;
  padding-top: 40px;
}

.login-card {
  width: 100%;
  padding: clamp(36px, 3.2vw, 50px) clamp(30px, 3vw, 48px);
  border: 1px solid #d5e4e0;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 22px 52px rgba(24, 80, 72, 0.1);
}

.login-card__heading {
  text-align: center;
}

.login-card__heading h2 {
  color: #0b4b49;
  font-size: 34px;
  letter-spacing: -0.025em;
}

.login-card__heading p {
  margin-top: 10px;
  color: #6a817e;
  font-size: 15px;
}

.login-form {
  margin-top: 42px;
}

.login-form__field + .login-form__field {
  margin-top: 24px;
}

.login-form__field label {
  display: inline-block;
  margin-bottom: 9px;
  color: #153f3d;
  font-size: 15px;
  font-weight: 700;
}

.login-form__field input {
  width: 100%;
  min-height: 62px;
  padding: 0 18px;
  border: 1px solid #cadbd7;
  border-radius: 10px;
  outline: 2px solid transparent;
  outline-offset: 2px;
  color: #153f3d;
  background: #f2f7fb;
  font-size: 16px;
  transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
}

.login-form__field input::placeholder {
  color: #91a6a8;
}

.login-form__field input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(8, 127, 114, 0.12);
}

.login-form__field input:focus-visible {
  outline-color: var(--color-primary);
}

.login-form__password-control {
  position: relative;
}

.login-form__password-control input {
  padding-right: 72px;
}

.login-form__password-toggle {
  position: absolute;
  top: 50%;
  right: 10px;
  min-width: 52px;
  min-height: 40px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--radius-sm);
  color: #5c7877;
  background: transparent;
  cursor: pointer;
  transform: translateY(-50%);
}

.login-form__password-toggle:hover,
.login-form__password-toggle:focus-visible {
  color: var(--color-primary);
  background: var(--color-primary-pale);
}

.login-form__password-toggle:focus-visible {
  outline: var(--focus-outline);
  outline-offset: 2px;
}

.login-form__error {
  min-height: 22px;
  margin-top: 12px;
  color: var(--color-danger);
  font-size: 13px;
}

.login-form__submit {
  width: 100%;
  min-height: 62px;
  margin-top: 10px;
  border: 0;
  border-radius: 10px;
  color: #fff;
  background: #0d8d7e;
  box-shadow: 0 12px 24px rgba(8, 127, 114, 0.18);
  cursor: pointer;
  font-size: 18px;
  font-weight: 700;
  transition:
    transform var(--duration-fast) ease,
    box-shadow var(--duration-fast) ease,
    opacity var(--duration-fast) ease;
}

.login-form__submit:hover:not(:disabled),
.login-form__submit:focus-visible:not(:disabled) {
  background: #087f72;
  box-shadow: 0 14px 28px rgba(8, 127, 114, 0.24);
  transform: translateY(-1px);
}

.login-form__submit:focus-visible:not(:disabled) {
  outline: var(--focus-outline);
  outline-offset: 3px;
}

.login-form__submit:disabled {
  cursor: wait;
  opacity: 0.72;
}

.login-page__slogan {
  margin: 82px 0 0;
  color: #66817e;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-align: center;
}

@media (min-width: 1600px) {
  .login-page__welcome h1,
  .login-page__description,
  .login-page__capabilities {
    transform: translateX(clamp(42px, 3vw, 56px));
  }

  .login-page__illustration {
    margin-left: clamp(42px, 3vw, 56px);
  }
}

@media (max-width: 1280px) {
  .login-page__main {
    grid-template-columns: minmax(0, 1fr) minmax(380px, 0.78fr);
    gap: 42px;
  }

  .login-page__welcome h1 {
    font-size: clamp(36px, 3.6vw, 48px);
    white-space: normal;
  }

  .login-page__capabilities {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 18px;
  }

  .login-page__capability:nth-child(3) {
    border-left: 0;
  }
}

@media (max-width: 880px) {
  .login-page__brand-bar {
    min-height: 74px;
    padding: 0 22px;
  }

  .login-page__brand-mark {
    width: 42px;
    height: 42px;
  }

  .login-page__brand-text strong {
    font-size: 20px;
  }

  .login-page__brand-text span {
    font-size: 11px;
  }

  .login-page__main {
    display: block;
    min-height: calc(100vh - 74px);
    padding: 38px 22px 44px;
  }

  .login-page__welcome {
    text-align: center;
  }

  .login-page__welcome h1 {
    margin: 0 auto;
    font-size: clamp(32px, 7vw, 44px);
  }

  .login-page__description {
    max-width: 680px;
    margin-right: auto;
    margin-left: auto;
    font-size: 16px;
  }

  .login-page__capabilities {
    max-width: 620px;
    margin-right: auto;
    margin-left: auto;
  }

  .login-page__illustration {
    width: min(680px, 100%);
    height: clamp(240px, 52vw, 340px);
    margin: 24px auto 0;
  }

  .login-page__access {
    max-width: 560px;
    margin: 30px auto 0;
    padding-top: 0;
  }
}

@media (max-width: 480px) {
  .login-page__brand-text span {
    display: none;
  }

  .login-page__illustration {
    display: none;
  }

  .login-page__capabilities {
    margin-top: 22px;
  }

  .login-page__capability {
    padding: 0 8px;
    font-size: 13px;
  }

  .login-card {
    padding: 30px 22px;
    border-radius: 16px;
  }

  .login-card__heading h2 {
    font-size: 28px;
  }

  .login-form {
    margin-top: 32px;
  }

  .login-form__field input,
  .login-form__submit {
    min-height: 56px;
  }

  .login-page__slogan {
    margin-top: 26px;
    font-size: 14px;
  }
}
</style>
