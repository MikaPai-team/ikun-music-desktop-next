import { computed, watch, ref, onBeforeUnmount } from '@common/utils/vueTools'
import { isFullscreen } from '@renderer/store'
import { getFontSizeWithScreen } from '@renderer/utils'
import { appSetting } from '@renderer/store/setting'

const useKeyEvent = ({ handleSelectAllData, listRef }) => {
  const keyEvent = {
    isShiftDown: false,
    isModDown: false,
  }

  const handle_key_shift_down = () => {
    keyEvent.isShiftDown ||= true
  }
  const handle_key_shift_up = () => {
    keyEvent.isShiftDown &&= false
  }
  const handle_key_mod_down = () => {
    keyEvent.isModDown ||= true
  }
  const handle_key_mod_up = () => {
    keyEvent.isModDown &&= false
  }
  const handle_key_mod_a_down = ({ event }) => {
    if (event.target.tagName == 'INPUT' || document.activeElement != listRef.value?.$el) return
    event.preventDefault()
    if (event.repeat) return
    keyEvent.isModDown = false
    handleSelectAllData()
  }

  onBeforeUnmount(() => {
    window.key_event.off('key_shift_down', handle_key_shift_down)
    window.key_event.off('key_shift_up', handle_key_shift_up)
    window.key_event.off('key_mod_down', handle_key_mod_down)
    window.key_event.off('key_mod_up', handle_key_mod_up)
    window.key_event.off('key_mod+a_down', handle_key_mod_a_down)
  })
  window.key_event.on('key_shift_down', handle_key_shift_down)
  window.key_event.on('key_shift_up', handle_key_shift_up)
  window.key_event.on('key_mod_down', handle_key_mod_down)
  window.key_event.on('key_mod_up', handle_key_mod_up)
  window.key_event.on('key_mod+a_down', handle_key_mod_a_down)

  return keyEvent
}

export default ({ listRef, list, visibleTracks }) => {
  const selectedList = ref([])

  let lastSelectIndex = -1
  const listItemHeight = computed(() => {
    return Math.ceil(
      (isFullscreen.value ? getFontSizeWithScreen() : appSetting['common.fontSize']) * 2.3
    )
  })

  const removeAllSelect = () => {
    selectedList.value = []
    lastSelectIndex = -1
  }
  const handleSelectAllData = () => {
    selectedList.value = [...visibleTracks.value]
    lastSelectIndex = 0
  }
  const keyEvent = useKeyEvent({ listRef, handleSelectAllData })

  const handleSelectData = (clickIndex) => {
    const music = list.value[clickIndex]
    const visibleIndex = visibleTracks.value.indexOf(music)
    if (visibleIndex < 0) return
    if (keyEvent.isShiftDown) {
      if (selectedList.value.length) {
        selectedList.value = []
        if (lastSelectIndex !== visibleIndex) {
          selectedList.value = visibleTracks.value.slice(
            Math.min(lastSelectIndex, visibleIndex),
            Math.max(lastSelectIndex, visibleIndex) + 1
          )
          if (visibleIndex < lastSelectIndex) selectedList.value.reverse()
        }
      } else {
        selectedList.value.push(music)
        lastSelectIndex = visibleIndex
      }
    } else if (keyEvent.isModDown) {
      lastSelectIndex = visibleIndex
      let index = selectedList.value.indexOf(music)
      if (index < 0) {
        selectedList.value.push(music)
      } else {
        selectedList.value.splice(index, 1)
      }
    } else if (selectedList.value.length) {
      removeAllSelect()
    }
  }

  watch(visibleTracks, removeAllSelect)

  return {
    selectedList,
    listItemHeight,
    removeAllSelect,
    handleSelectData,
  }
}
