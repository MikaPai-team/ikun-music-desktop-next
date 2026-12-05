import { computed, ref, watch, onBeforeUnmount } from '@common/utils/vueTools'
import { LIST_IDS } from '@common/constants'
import { appSetting, updateSetting } from '@renderer/store/setting'
import {
  FILTER_TYPES,
  emptyFilters,
  parseLocalFilterState,
  indexLocalMusic,
  filterLocalMusic,
  groupLocalMusicByArtist,
  getFilterOptions,
} from './localFilter'

export default ({ props, list }) => {
  const isLocal = computed(() => props.listId === LIST_IDS.LOCAL)
  const saved = parseLocalFilterState(isLocal.value ? appSetting['localMusic.filterState'] : '')
  const query = ref(saved.query)
  const appliedQuery = ref(saved.query)
  const filters = ref(saved.filters)
  const index = computed(() => indexLocalMusic(list.value))
  const types = computed(() => {
    const hasLocalFiles = isLocal.value || list.value.some((music) => music.source === 'local')
    return FILTER_TYPES.filter((type) => {
      if (type === 'folders' || type === 'formats') return hasLocalFiles
      if (type === 'qualities') return !isLocal.value
      return true
    })
  })
  const selectedArtists = computed(() => [...new Set(filters.value.artists)])
  const group = (items) => {
    const list = items.map((item) => item.music)
    if (selectedArtists.value.length < 2) return list
    const groups = groupLocalMusicByArtist(list, selectedArtists.value)
    return [...groups.values()].flatMap((indexes) => indexes.map((index) => list[index]))
  }
  const matches = computed(() =>
    filterLocalMusic(index.value, filters.value, appliedQuery.value)
  )
  const wholeLibrarySearch = computed(() =>
    isLocal.value &&
    !!appliedQuery.value.trim() &&
    !matches.value.length &&
    types.value.some((type) => filters.value[type].length > 0)
  )
  const filteredList = computed(() => {
    const items = wholeLibrarySearch.value
      ? filterLocalMusic(index.value, emptyFilters(), appliedQuery.value)
      : matches.value
    return items.map((item) => item.music)
  })
  const localPlaybackList = computed(() => group(filterLocalMusic(index.value, filters.value)))
  const options = computed(() =>
    Object.fromEntries(
      types.value.map((type) => [
        type,
        getFilterOptions(
          index.value,
          type,
          filterLocalMusic(index.value, filters.value, appliedQuery.value, type)
        ),
      ])
    )
  )
  const total = computed(() => list.value.length)
  const resultCount = computed(() => filteredList.value.length)
  const hasFilters = computed(
    () => !!query.value.trim() || FILTER_TYPES.some((type) => filters.value[type].length)
  )
  let searchTimer

  // 设置合并只接受原始类型；用 JSON 字符串保存，写盘不等待搜索防抖或页面退出。
  watch(
    () => [query.value, filters.value],
    () => {
      if (!isLocal.value) return
      updateSetting({
        'localMusic.filterState': JSON.stringify({ query: query.value, filters: filters.value }),
      })
    },
    { flush: 'sync' }
  )
  watch(query, (value) => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      appliedQuery.value = value
    }, 180)
  })

  const setFilter = (type, keys) => {
    filters.value = { ...filters.value, [type]: [...keys] }
  }
  const clearFilters = () => {
    query.value = ''
    appliedQuery.value = ''
    filters.value = emptyFilters()
  }

  watch(() => props.listId, () => {
    clearTimeout(searchTimer)
    clearFilters()
  })
  onBeforeUnmount(() => clearTimeout(searchTimer))

  return {
    query,
    filters,
    types,
    isLocal,
    filteredList,
    wholeLibrarySearch,
    localPlaybackList,
    selectedArtists,
    options,
    total,
    resultCount,
    hasFilters,
    setFilter,
    clearFilters,
  }
}
