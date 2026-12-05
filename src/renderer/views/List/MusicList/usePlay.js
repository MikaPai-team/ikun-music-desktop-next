import { LIST_IDS } from '@common/constants'
import { toRaw, watch } from '@common/utils/vueTools'
import { addTempPlayList, removeTempPlayList } from '@renderer/store/player/action'
import { playInfo, playMusicInfo, tempPlayList } from '@renderer/store/player/state'
import { getListMusics, overwriteListMusics } from '@renderer/store/list/action'
import { playList, playListById, playNext } from '@renderer/core/player'
import { dialog } from '@renderer/plugins/Dialog'

let localPlayback = Promise.resolve()

export default ({
  props,
  selectedList,
  list,
  removeAllSelect,
  query,
  localPlaybackList,
  localPlaybackQueue,
}) => {
  let queueLoadId = 0
  watch(
    () => [props.listId, playInfo.playerListId],
    ([listId, playerListId]) => {
      const loadId = ++queueLoadId
      if (listId !== LIST_IDS.LOCAL || playerListId !== LIST_IDS.LOCAL_VIEW) {
        localPlaybackQueue.value = []
        return
      }
      void getListMusics(LIST_IDS.LOCAL_VIEW).then((queue) => {
        if (
          loadId === queueLoadId &&
          props.listId === LIST_IDS.LOCAL &&
          playInfo.playerListId === LIST_IDS.LOCAL_VIEW
        ) {
          localPlaybackQueue.value = queue
        }
      }).catch((error) => console.error(error))
    },
    { immediate: true }
  )
  let clickTime = 0
  let clickIndex = -1

  const handlePlayMusic = (index, fromSearch = false) => {
    if (props.listId !== LIST_IDS.LOCAL) {
      playList(props.listId, index)
      return
    }

    const music = list.value[index]
    if (!music) return
    const searching = fromSearch || !!query.value.trim()
    const tracks = localPlaybackList.value.map(toRaw)
    const listId = LIST_IDS.LOCAL_VIEW

    localPlayback = localPlayback
      .then(async () => {
        const savedQueue = await getListMusics(listId)
        const activeListId = playInfo.playerListId
        if (searching && activeListId !== listId && playMusicInfo.musicInfo) {
          const index = tempPlayList.findIndex((entry) => entry.musicInfo.id === music.id)
          if (index >= 0) removeTempPlayList(index)
          addTempPlayList([{ listId: LIST_IDS.LOCAL, musicInfo: toRaw(music), isTop: true }])
          await playNext()
          return
        }
        const keepQueue = searching && activeListId === listId && savedQueue.length > 0
        const queue = keepQueue ? [...savedQueue] : tracks
        const needsSong = !queue.some(({ id }) => id === music.id)
        if (needsSong) {
          const position = keepQueue ? playInfo.playerPlayIndex + 1 : queue.length
          queue.splice(position, 0, toRaw(music))
        }
        if (!keepQueue || needsSong) await overwriteListMusics({ listId, musicInfos: queue })
        if (keepQueue && playInfo.playerListId !== listId) return
        playListById(listId, music.id, { preserveQueue: keepQueue })
        queueLoadId++
        localPlaybackQueue.value = queue
      })
      .catch((error) => {
        console.error(error)
        void dialog(window.i18n.t('local__play_queue_error'))
      })
  }

  const handlePlayMusicLater = (index, single) => {
    if (selectedList.value.length && !single) {
      addTempPlayList(selectedList.value.map((s) => ({ listId: props.listId, musicInfo: s })))
      removeAllSelect()
    } else {
      addTempPlayList([{ listId: props.listId, musicInfo: list.value[index] }])
    }
  }

  const doubleClickPlay = (index) => {
    if (window.performance.now() - clickTime > 400 || clickIndex !== index) {
      clickTime = window.performance.now()
      clickIndex = index
      return
    }
    handlePlayMusic(index)
    clickTime = 0
    clickIndex = -1
  }

  return {
    handlePlayMusic,
    handlePlayMusicLater,
    doubleClickPlay,
  }
}
