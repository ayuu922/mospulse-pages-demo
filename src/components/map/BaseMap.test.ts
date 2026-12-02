// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { MapStatusVM } from '@/types/viewModels/map'
import BaseMap from './BaseMap.vue'

const readyStatus: MapStatusVM = {
  status: 'ready',
  title: '地图已就绪',
  description: '正式业务数据',
  source: 'processed',
}

function mountMap(status: MapStatusVM, showReadyStatus?: boolean) {
  return mount(BaseMap, {
    props: {
      ariaLabel: '测试地图',
      status,
      showReadyStatus,
    },
    global: {
      stubs: {
        'el-icon': { template: '<span><slot /></span>' },
        'el-button': { template: '<button><slot /></button>' },
      },
    },
  })
}

describe('BaseMap ready status visibility', () => {
  it('默认保留既有 ready 状态能力', () => {
    expect(mountMap(readyStatus).find('.map-status').exists()).toBe(true)
  })

  it('关闭 ready 状态浮层但保留错误恢复状态', async () => {
    const wrapper = mountMap(readyStatus, false)

    expect(wrapper.find('.map-status').exists()).toBe(false)

    await wrapper.setProps({
      status: {
        status: 'error',
        title: '地图加载失败',
        description: '底图服务暂不可用',
        retryable: true,
      },
    })

    expect(wrapper.get('.map-status').text()).toContain('底图服务暂不可用')
    expect(wrapper.get('.map-status button').text()).toContain('重新加载')
  })
})
