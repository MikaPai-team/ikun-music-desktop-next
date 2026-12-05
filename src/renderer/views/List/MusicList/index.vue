<template>
  <div :class="$style.list">
    <filter-bar
      v-model:query="query"
      :key="listId"
      :class="$style.filterBar"
      :filters="filters"
      :options="options"
      :types="types"
      :total="total"
      :result-count="resultCount"
      :has-filters="hasFilters"
      :whole-library-search="wholeLibrarySearch"
      :search-label="isLocal ? 'local__search_placeholder' : 'list__search_placeholder'"
      @filter="setFilter"
      @clear="clearFilters"
    />
    <div class="thead">
      <table>
        <thead>
          <tr v-if="actionButtonsVisible">
            <th class="num" style="width: 5%">#</th>
            <th class="nobreak">{{ $t('music_name') }}</th>
            <th class="nobreak" style="width: 22%">{{ $t('music_singer') }}</th>
            <th class="nobreak" style="width: 22%">{{ $t('music_album') }}</th>
            <th class="nobreak" style="width: 9%">{{ $t('music_time') }}</th>
            <th class="nobreak" style="width: 16%">{{ $t('action') }}</th>
          </tr>
          <tr v-else>
            <th class="num" style="width: 5%">#</th>
            <th class="nobreak">{{ $t('music_name') }}</th>
            <th class="nobreak" style="width: 25%">{{ $t('music_singer') }}</th>
            <th class="nobreak" style="width: 28%">{{ $t('music_album') }}</th>
            <th class="nobreak" style="width: 10%">{{ $t('music_time') }}</th>
          </tr>
        </thead>
      </table>
    </div>
    <div v-show="resultCount && !loading" ref="dom_listContent" :class="$style.content">
      <base-virtualized-list
        ref="listRef"
        v-slot="{ item: { isArtistGroup, artist, groupKey, groupType, count, music, musicIndex } }"
        :list="displayRows"
        key-name="id"
        :item-height="listItemHeight"
        container-class="scroll"
        content-class="list"
        @scroll="saveListPosition"
        @contextmenu.capture="handleListRightClick"
      >
        <button
          v-if="isArtistGroup"
          type="button"
          :class="$style.artistGroup"
          :aria-expanded="!collapsedArtists.has(groupKey)"
          @click="toggleArtist(groupKey)"
        >
          <span :class="$style.chevron" aria-hidden="true" />
          <span :class="$style.artistName" :title="groupType === 'artist' ? artist : undefined">{{
            groupType === 'singles'
              ? $t('local__single_tracks')
              : artist === unknownArtist
                ? $t('local__unknown_artists')
                : artist
          }}</span>
          <span :class="$style.artistCount">{{ $t('local__total_count', { count }) }}</span>
        </button>
        <template v-else>
          <div
            class="list-item"
            :class="[
              { [$style.active]: playerInfo.isPlayList && playerInfo.playIndex === musicIndex },
              { selected: selectedIndex == musicIndex || rightClickSelectedIndex == musicIndex },
              { active: selectedList.includes(music) },
              { disabled: !assertApiSupport(music.source) },
            ]"
            @click="handleListItemClick(musicIndex)"
            @contextmenu="handleListItemRightClick($event, musicIndex)"
          >
            <div class="list-item-cell no-select" :class="$style.num" style="flex: 0 0 5%">
              <transition name="play-active">
                <div
                  v-if="playerInfo.isPlayList && playerInfo.playIndex === musicIndex"
                  :class="$style.playIcon"
                >
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    xlink="http://www.w3.org/1999/xlink"
                    height="50%"
                    viewBox="0 0 512 512"
                    space="preserve"
                  >
                    <use xlink:href="#icon-play-outline" />
                  </svg>
                </div>
                <div v-else class="num">{{ musicIndex + 1 }}</div>
              </transition>
            </div>
            <div
              class="list-item-cell auto name"
              :aria-label="actionButtonsVisible ? music.name : undefined"
            >
              <span class="select name" :aria-label="music.name">{{ music.name }}</span>
              <span
                v-if="music.source != 'local' && music.meta._qualitys.master"
                class="no-select badge badge-theme-primary"
                >{{ $t('tag__lossless_master') }}</span
              >
              <span
                v-else-if="
                  actionButtonsVisible && music.source != 'local' && music.meta._qualitys.atmos_plus
                "
                class="no-select badge badge-theme-primary"
                >{{ $t('tag__lossless_atmos_plus') }}</span
              >
              <span
                v-else-if="music.source != 'local' && music.meta._qualitys.atmos"
                class="no-select badge badge-theme-primary"
                >{{ $t('tag__lossless_atmos') }}</span
              >
              <span
                v-else-if="music.source != 'local' && music.meta._qualitys.hires"
                class="no-select badge badge-theme-primary"
                >{{ $t('tag__lossless_hires') }}</span
              >
              <span
                v-else-if="music.source != 'local' && music.meta._qualitys.flac"
                class="no-select badge badge-theme-primary"
                >{{ $t('tag__lossless') }}</span
              >
              <span
                v-else-if="music.source != 'local' && music.meta._qualitys['320k']"
                class="no-select badge badge-theme-secondary"
                >{{ $t('tag__high_quality') }}</span
              >
              <span
                v-else-if="music.source != 'local' && music.meta._qualitys['128k']"
                class="no-select badge badge-theme-secondary"
                >128K</span
              >
              <span v-if="isShowSource" class="no-select badge badge-theme-tertiary">{{
                $t(`source_${music.source}`)
              }}</span>
            </div>
            <div
              class="list-item-cell"
              :style="{ flex: actionButtonsVisible ? '0 0 22%' : '0 0 25%' }"
            >
              <span class="select" :aria-label="music.singer">{{ music.singer }}</span>
            </div>
            <div
              class="list-item-cell"
              :style="{ flex: actionButtonsVisible ? '0 0 22%' : '0 0 28%' }"
            >
              <span class="select" :aria-label="music.meta.albumName">{{ music.meta.albumName }}</span>
            </div>
            <div
              class="list-item-cell"
              :style="{ flex: actionButtonsVisible ? '0 0 9%' : '0 0 10%' }"
            >
              <span class="no-select">{{ music.interval || '--/--' }}</span>
            </div>
            <div
              v-if="actionButtonsVisible"
              class="list-item-cell"
              style="flex: 0 0 16%; padding-left: 0; padding-right: 0"
            >
              <material-list-buttons
                :index="musicIndex"
                :download-btn="assertApiSupport(music.source) && music.source != 'local'"
                @btn-click="handleListBtnClick"
              />
            </div>
          </div>
        </template>
      </base-virtualized-list>
    </div>
    <div v-if="loading || !resultCount" :class="$style.noItem">
      <slot name="empty" :has-filters="hasFilters" :clear-filters="clearFilters">
        <p>{{ $t(hasFilters ? 'local__no_results' : 'no_item') }}</p>
      </slot>
    </div>
    <common-list-add-modal
      v-model:show="isShowListAdd"
      :is-move="isMove"
      :from-list-id="listId"
      :music-info="selectedAddMusicInfo"
      :exclude-list-id="excludeListIds"
      teleport="#view"
    />
    <common-list-add-multiple-modal
      v-model:show="isShowListAddMultiple"
      :from-list-id="listId"
      :is-move="isMoveMultiple"
      :music-list="selectedMusicInArtistOrder"
      :exclude-list-id="excludeListIds"
      teleport="#view"
      @confirm="removeAllSelect"
    />
    <common-download-modal
      v-model:show="isShowDownload"
      :music-info="selectedDownloadMusicInfo"
      teleport="#view"
      :list-id="listId"
    />
    <common-download-multiple-modal
      v-model:show="isShowDownloadMultiple"
      :list="selectedList"
      teleport="#view"
      :list-id="listId"
      @confirm="removeAllSelect"
    />
    <search-list :list="list" :visible="isShowSearchBar" @action="handleMusicSearchAction" />
    <music-sort-modal
      v-model:show="isShowMusicSortModal"
      :music-info="selectedSortMusicInfo"
      :selected-num="selectedNum"
      @confirm="sortMusic"
    />
    <music-toggle-modal
      v-model:show="isShowMusicToggleModal"
      :music-info="selectedToggleMusicInfo"
      @toggle="toggleSource"
    />
    <base-menu
      v-model="isShowItemMenu"
      :menus="menus"
      :xy="menuLocation"
      item-name="name"
      @menu-click="handleMenuClick"
    />
  </div>
</template>

<script>
import { computed, nextTick, ref, watch } from '@common/utils/vueTools'
import { groupLocalMusicByArtist, UNKNOWN_KEY } from '../../Local/localFilter'
import FilterBar from '../../Local/components/FilterBar.vue'
import useListFilter from '../../Local/useLocalFilter'
import { clipboardWriteText } from '@common/utils/electron'
import { assertApiSupport } from '@renderer/store/utils'
import SearchList from './components/SearchList.vue'
import MusicSortModal from './components/MusicSortModal.vue'
import MusicToggleModal from './components/MusicToggleModal.vue'
import useListInfo from './useListInfo'
import useList from './useList'
import useMenu from './useMenu'
import usePlay from './usePlay'
import useMusicDownload from './useMusicDownload'
import useMusicAdd from './useMusicAdd'
import useSort from './useSort'
import useMusicActions from './useMusicActions'
import useSearch from './useSearch'
import useListScroll from './useListScroll'
import useMusicToggle from './useMusicToggle'
import { appSetting } from '@renderer/store/setting'
export default {
  name: 'MusicList',
  components: {
    FilterBar,
    SearchList,
    MusicSortModal,
    MusicToggleModal,
  },
  props: {
    listId: {
      type: String,
      required: true,
    },
    loading: Boolean,
  },
  emits: ['show-menu'],
  setup(props, { emit }) {
    const actionButtonsVisible = appSetting['list.actionButtonsVisible']

    let scrollIndex = null
    let isAnimation = false
    const handleRestoreScroll = (_scrollIndex, _isAnimation) => {
      scrollIndex = _scrollIndex
      isAnimation = _isAnimation
      if (isAnimation) void restoreScroll(scrollIndex, isAnimation)
      // console.log('handleRestoreScroll', scrollIndex, isAnimation)
    }
    const onLoadedList = () => {
      // console.log('restoreScroll', scrollIndex, isAnimation)
      void restoreScroll(scrollIndex, isAnimation)
    }

    const {
      rightClickSelectedIndex,
      selectedIndex,
      dom_listContent,
      listRef,
      list,
      playerInfo,
      setSelectedIndex,
      isShowSource,
      excludeListIds,
    } = useListInfo({ props, onLoadedList })

    const {
      query,
      filters,
      types,
      isLocal,
      options,
      total,
      resultCount,
      hasFilters,
      filteredList,
      wholeLibrarySearch,
      localPlaybackList,
      selectedArtists,
      setFilter,
      clearFilters,
    } = useListFilter({ props, list })
    const collapsedArtists = ref(new Set())
    const singleTracksGroupKey = '__queued_singles__'
    const localPlaybackQueue = ref([])
    watch(() => props.listId, () => collapsedArtists.value.clear())
    const artistGroups = computed(() =>
      selectedArtists.value.length > 1 && !wholeLibrarySearch.value
        ? groupLocalMusicByArtist(filteredList.value, selectedArtists.value)
        : null
    )
    const sourceIndexes = computed(() => new Map(list.value.map((music, index) => [music.id, index])))
    const queuedSingles = computed(() => {
      if (!artistGroups.value) return []
      const visibleIds = new Set(localPlaybackList.value.map((music) => music.id))
      return localPlaybackQueue.value
        .filter((music) => !visibleIds.has(music.id))
        .map((music) => ({ music, musicIndex: sourceIndexes.value.get(music.id) }))
        .filter(({ musicIndex }) => musicIndex !== undefined)
    })
    const trackRows = computed(() =>
      filteredList.value.map((music) => ({
        id: `track:${music.id}`,
        music,
        musicIndex: sourceIndexes.value.get(music.id),
      }))
    )
    const displayRows = computed(() => {
      if (!artistGroups.value) return trackRows.value
      const rows = []
      for (const [artist, indexes] of artistGroups.value) {
        if (!indexes.length) continue
        if (artist !== null) {
          rows.push({
            id: `artist:${artist}`,
            isArtistGroup: true,
            artist,
            groupKey: artist,
            groupType: 'artist',
            count: indexes.length,
          })
          if (collapsedArtists.value.has(artist)) continue
        }
        for (const index of indexes) {
          rows.push(trackRows.value[index])
        }
      }
      if (queuedSingles.value.length) {
        rows.push({
          id: `artist:${singleTracksGroupKey}`,
          isArtistGroup: true,
          groupKey: singleTracksGroupKey,
          groupType: 'singles',
          count: queuedSingles.value.length,
        })
        if (!collapsedArtists.value.has(singleTracksGroupKey)) {
          rows.push(
            ...queuedSingles.value.map(({ music, musicIndex }) => ({
              id: `track:${music.id}`,
              music,
              musicIndex,
            }))
          )
        }
      }
      return rows
    })
    const visibleTracks = computed(() =>
      displayRows.value.filter((row) => !row.isArtistGroup).map((row) => row.music)
    )

    const toggleArtist = (artist) => {
      if (collapsedArtists.value.delete(artist)) return
      collapsedArtists.value.add(artist)
      removeAllSelect()
    }

    const scrollToMusicIndex = (index, animate, onScrollEnd) => {
      let trackIndex = trackRows.value.findIndex((row) => row.musicIndex === index)
      if (trackIndex < 0 && list.value[index]) {
        clearFilters()
        trackIndex = trackRows.value.findIndex((row) => row.musicIndex === index)
      }
      for (const [artist, indexes] of artistGroups.value ?? []) {
        if (indexes.includes(trackIndex)) {
          collapsedArtists.value.delete(artist)
          break
        }
      }
      if (queuedSingles.value.some((row) => row.musicIndex === index)) {
        collapsedArtists.value.delete(singleTracksGroupKey)
      }
      void nextTick(() => {
        const rowIndex = displayRows.value.findIndex((row) => row.musicIndex === index)
        if (rowIndex >= 0) {
          listRef.value?.scrollToIndex(rowIndex, -150, animate, onScrollEnd)
        }
      })
    }

    const { selectedList, listItemHeight, handleSelectData, removeAllSelect } = useList({
      listRef,
      list,
      visibleTracks,
    })

    const selectedMusicInArtistOrder = computed(() => {
      if (!artistGroups.value || selectedList.value.length < 2) return selectedList.value
      const groups = groupLocalMusicByArtist(selectedList.value, selectedArtists.value)
      return [...groups.values()].flatMap((indexes) =>
        indexes.map((index) => selectedList.value[index])
      )
    })

    const { handlePlayMusic, handlePlayMusicLater, doubleClickPlay } = usePlay({
      props,
      selectedList: selectedMusicInArtistOrder,
      list,
      removeAllSelect,
      query,
      localPlaybackList,
      localPlaybackQueue,
    })

    const {
      isShowListAdd,
      isMove,
      isShowListAddMultiple,
      isMoveMultiple,
      selectedAddMusicInfo,
      handleShowMusicAddModal,
      handleShowMusicMoveModal,
    } = useMusicAdd({ selectedList, list })

    const {
      isShowDownload,
      isShowDownloadMultiple,
      selectedDownloadMusicInfo,
      handleShowDownloadModal,
    } = useMusicDownload({ selectedList, list })

    const {
      isShowMusicSortModal,
      selectedNum,
      selectedSortMusicInfo,
      handleShowSortModal,
      sortMusic,
    } = useSort({ props, list, selectedList, removeAllSelect })

    const {
      handleShowMusicToggleModal,
      isShowMusicToggleModal,
      selectedToggleMusicInfo,
      toggleSource,
    } = useMusicToggle(props, list)

    const {
      handleSearch,
      handleOpenMusicDetail,
      handleCopyName,
      handleDislikeMusic,
      handleRemoveMusic,
    } = useMusicActions({ props, list, removeAllSelect, selectedList })

    const { menus, menuLocation, isShowItemMenu, showMenu, menuClick } = useMenu({
      assertApiSupport,
      emit,

      handleShowDownloadModal,
      handlePlayMusic,
      handlePlayMusicLater,
      handleShowMusicToggleModal,
      handleSearch,
      handleShowMusicAddModal,
      handleShowMusicMoveModal,
      handleShowSortModal,
      handleOpenMusicDetail,
      handleCopyName,
      handleDislikeMusic,
      handleRemoveMusic,
    })

    const { isShowSearchBar, searchList, handleMusicSearchAction } = useSearch({
      setSelectedIndex,
      handlePlayMusic,
      scrollToMusicIndex,
    })

    const { saveListPosition, restoreScroll } = useListScroll({
      props,
      listRef,
      list,
      handleRestoreScroll,
      scrollToMusicIndex,
    })

    const handleListItemClick = (index) => {
      if (rightClickSelectedIndex.value > -1) return
      handleSelectData(index)
      doubleClickPlay(index)
    }
    const handleListItemRightClick = (event, index) => {
      if (!list.value[index]) return
      rightClickSelectedIndex.value = index
      showMenu(event, list.value[index], index)
    }
    const handleMenuClick = (action) => {
      let index = rightClickSelectedIndex.value
      rightClickSelectedIndex.value = -1
      menuClick(list.value[index] ? action : null, index)
    }
    const handleListRightClick = (event) => {
      if (!event.target.classList.contains('select')) return
      event.stopImmediatePropagation()
      let classList = dom_listContent.value.classList
      classList.add('copying')
      window.requestAnimationFrame(() => {
        let str = window.getSelection().toString()
        classList.remove('copying')
        str = str
          .split(/\n\n/)
          .map((s) => s.replace(/\n/g, '  '))
          .join('\n')
          .trim()
        if (!str.length) return
        clipboardWriteText(str)
      })
    }
    const handleListBtnClick = ({ action, index }) => {
      switch (action) {
        case 'download':
          handleShowDownloadModal(index, true)
          break
        case 'play':
          handlePlayMusic(index)
          break
        case 'search':
          handleSearch(index)
          break
        case 'listAdd':
          handleShowMusicAddModal(index, true)
          break
      }
    }
    const scrollToTop = () => {
      listRef.value.scrollTo(0, true)
    }

    return {
      query,
      filters,
      options,
      types,
      isLocal,
      total,
      resultCount,
      hasFilters,
      wholeLibrarySearch,
      setFilter,
      clearFilters,
      listItemHeight,
      displayRows,
      collapsedArtists,
      toggleArtist,
      unknownArtist: UNKNOWN_KEY,
      localPlaybackQueue,
      handleListItemClick,
      selectedList,
      selectedMusicInArtistOrder,
      handleListItemRightClick,
      removeAllSelect,
      handleListBtnClick,
      rightClickSelectedIndex,
      selectedIndex,
      dom_listContent,
      listRef,
      excludeListIds,

      menus,
      isShowItemMenu,
      menuLocation,
      handleMenuClick,

      handleListRightClick,
      assertApiSupport,

      isShowListAdd,
      isMove,
      isShowListAddMultiple,
      isMoveMultiple,
      selectedAddMusicInfo,

      isShowMusicSortModal,
      selectedNum,
      selectedSortMusicInfo,
      sortMusic,

      isShowDownload,
      isShowDownloadMultiple,
      selectedDownloadMusicInfo,

      scrollToTop,

      isShowSearchBar,
      searchList,
      handleMusicSearchAction,

      list,
      playerInfo,

      saveListPosition,
      isShowSource,
      handleRestoreScroll,

      actionButtonsVisible,

      isShowMusicToggleModal,
      selectedToggleMusicInfo,
      toggleSource,
    }
  },
}
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.list {
  overflow: hidden;
  min-width: 0;
  height: 100%;
  flex: auto;
  display: flex;
  flex-flow: column nowrap;

  :global(.list-item) {
    &.active {
      color: var(--color-button-font);
    }
  }

  :global {
    .label-source {
      color: var(--color-primary);
      padding: 5px;
      font-size: 0.8em;
      line-height: 1.2;
      opacity: 0.75;
      display: inline-block;
    }
  }
}

.artistGroup {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 0 14px;
  border: 0;
  border-bottom: 1px solid var(--color-primary-alpha-900);
  background: var(--color-content-background);
  color: var(--color-primary-font-hover);
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--color-primary-alpha-900);
  }

  &[aria-expanded='true'] .chevron {
    transform: rotate(45deg);
  }
}

.chevron {
  flex: none;
  width: 6px;
  height: 6px;
  border-right: 1px solid currentColor;
  border-bottom: 1px solid currentColor;
  transform: rotate(-45deg);
}

.artistName {
  min-width: 0;
  font-weight: 600;
  .mixin-ellipsis-1();
}

.artistCount {
  flex: none;
  color: var(--color-font-label);
  font-size: 0.85em;
}

.num {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.filterBar {
  z-index: 2;
}

.playIcon {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;

  color: var(--color-button-font);
  opacity: 0.7;
}

.content {
  min-height: 0;
  font-size: 14px;
  display: flex;
  flex-flow: column nowrap;
  flex: auto;
}

.noItem {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-flow: column nowrap;
  justify-content: center;
  align-items: center;

  p {
    font-size: 16px;
    color: var(--color-font-label);
  }
  .mixin-page-empty();
}
</style>
