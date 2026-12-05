import { ref, watch, computed, onBeforeUnmount } from '@common/utils/vueTools'
import { playMusicInfo, playInfo } from '@renderer/store/player/state'
import { getListMusics } from '@renderer/store/list/action'
import { appSetting } from '@renderer/store/setting'
import { LIST_IDS } from '@common/constants'

export default ({ props, onLoadedList }) => {
  const rightClickSelectedIndex = ref(-1)
  const selectedIndex = ref(-1)
  const dom_listContent = ref(null)
  const listRef = ref(null)

  const excludeListIds = computed(() => [props.listId])

  const list = ref([])
  watch(
    () => props.listId,
    (id, previousId) => {
      if (previousId !== undefined) list.value = []
      getListMusics(id).then((l) => {
        if (id != props.listId) return
        list.value = [...l]
        onLoadedList()
      })
    },
    {
      immediate: true,
    }
  )

  const playerInfo = computed(() => {
    if (props.listId === LIST_IDS.LOCAL && playMusicInfo.listId === LIST_IDS.LOCAL_VIEW) {
      return {
        isPlayList: true,
        playIndex: list.value.findIndex((music) => music.id === playMusicInfo.musicInfo?.id),
      }
    }
    return {
      isPlayList: playMusicInfo.listId === props.listId,
      playIndex: playInfo.playIndex,
    }
  })

  const setSelectedIndex = (index) => {
    selectedIndex.value = index
  }

  const isShowSource = computed(() => appSetting['list.isShowSource'])

  const handleMyListUpdate = (ids) => {
    const id = props.listId
    if (!ids.includes(id)) return
    getListMusics(id).then((l) => {
      if (id !== props.listId) return
      list.value = [...l]
    })
  }

  window.app_event.on('myListUpdate', handleMyListUpdate)

  onBeforeUnmount(() => {
    window.app_event.off('myListUpdate', handleMyListUpdate)
  })

  return {
    rightClickSelectedIndex,
    selectedIndex,
    dom_listContent,
    listRef,
    list,
    playerInfo,
    setSelectedIndex,
    isShowSource,
    excludeListIds,
  }
}
