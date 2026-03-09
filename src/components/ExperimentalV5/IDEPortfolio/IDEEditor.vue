<template>
  <main class="flex-1 flex flex-col bg-editor-bg relative min-w-0">
    <div ref="tabsContainer" class="flex bg-activity-bar-bg border-b border-border-color overflow-x-auto no-scrollbar">
      <div 
        v-for="(file, index) in openFiles" 
        :key="file.id"
        class="group select-none flex items-center gap-2 px-3 py-2 min-w-fit text-sm border-t-2 relative"
        :class="[
          activeFileId === file.id ? 'bg-editor-bg border-primary text-slate-200' : 'border-r border-border-color text-slate-500 hover:bg-sidebar-bg hover:text-slate-300 border-transparent',
          draggingIndex === index ? 'z-50 shadow-lg cursor-grabbing transition-none' : 'transition-transform duration-200 cursor-pointer'
        ]"
        :style="draggingIndex === index ? { transform: `translateX(${dragOffset}px)` } : {}"
        @mousedown="onMouseDown($event, file as any, index)"
      >
        <span class="material-symbols-outlined text-sm pointer-events-none" :class="file.iconColorClass || 'text-slate-400'">{{ file.icon }}</span>
        <span class="pointer-events-none">{{ file.name }}</span>
        <span 
          class="close-btn material-symbols-outlined text-sm hover:bg-slate-700 rounded p-0.5 ml-2 transition-opacity cursor-pointer z-10" 
          :class="activeFileId === file.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'"
          @mousedown.stop
          @click.stop="closeFile(file.id)"
        >
          close
        </span>
      </div>
    </div>
    
    <div class="flex items-center gap-1 px-4 py-1 text-xs text-slate-500 bg-editor-bg border-b border-border-color/50">
      <span>alex-portfolio</span>
      <span class="material-symbols-outlined text-sm">chevron_right</span>
      <span>{{ activeFileId }}</span>
    </div>
    
    <div class="flex-1 overflow-y-auto relative">
      <div class="flex min-h-full">
        <!-- Line numbers -->
        <div class="w-12 flex flex-col items-end pr-4 py-6 text-slate-600 font-mono text-sm select-none bg-editor-bg shrink-0">
          <div v-for="n in lineCount" :key="n" class="h-[24px] leading-[24px] text-right">{{ n }}</div>
        </div>
        
        <div class="flex-1 px-4 py-6 max-w-4xl">
          <div class="markdown-content font-sans" ref="contentContainer">
            <template v-if="activeFileId === 'README.md'">
              <h1 class="flex items-center gap-3">
                <span class="text-primary font-mono text-4xl">Hi, I'm Alex Chen</span>
                <span class="material-symbols-outlined text-3xl text-yellow-400 animate-pulse">waving_hand</span>
              </h1>
              
              <p class="text-xl text-slate-300">
                Creative Developer & UI/UX Designer specialized in building exceptional digital experiences.
              </p>
              
              <div class="mb-6 leading-[24px]">
                <span class="inline-block px-2 mr-2 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded text-xs font-mono" style="line-height: 22px; height: 24px; vertical-align: top; box-sizing: border-box;">React</span>
                <span class="inline-block px-2 mr-2 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded text-xs font-mono" style="line-height: 22px; height: 24px; vertical-align: top; box-sizing: border-box;">JavaScript</span>
                <span class="inline-block px-2 mr-2 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded text-xs font-mono" style="line-height: 22px; height: 24px; vertical-align: top; box-sizing: border-box;">Tailwind</span>
                <span class="inline-block px-2 mr-2 bg-green-500/10 text-green-400 border border-green-500/20 rounded text-xs font-mono" style="line-height: 22px; height: 24px; vertical-align: top; box-sizing: border-box;">Node.js</span>
                <span class="inline-block px-2 mr-2 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded text-xs font-mono" style="line-height: 22px; height: 24px; vertical-align: top; box-sizing: border-box;">Figma</span>
              </div>
              
              <h2>🚀 About Me</h2>
              <p>
                I'm a passionate developer with a knack for turning complex problems into simple, beautiful, and intuitive designs. Currently building the future of web applications.
              </p>
              
              <ul class="list-none pl-0 mt-6 mb-6 font-mono text-sm text-slate-400">
                <li class="flex items-center gap-2 h-[24px]">
                  <span class="material-symbols-outlined text-green-400 text-sm">check_circle</span>
                  <span>Based in San Francisco, CA</span>
                </li>
                <li class="flex items-center gap-2 h-[24px]">
                  <span class="material-symbols-outlined text-blue-400 text-sm">work</span>
                  <span>Senior Frontend Engineer at TechCorp</span>
                </li>
                <li class="flex items-center gap-2 h-[24px]">
                  <span class="material-symbols-outlined text-purple-400 text-sm">school</span>
                  <span>MS Computer Science, Stanford</span>
                </li>
              </ul>
              
              <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div class="bg-sidebar-bg border border-border-color rounded-lg p-[23px] h-[144px] box-border hover:border-slate-500 transition-colors cursor-pointer group">
                  <div class="flex items-center justify-between h-[24px] mb-[24px]">
                    <span class="text-blue-400 font-mono text-sm">latest-project</span>
                    <span class="material-symbols-outlined text-slate-500 group-hover:text-white transition-colors">arrow_outward</span>
                  </div>
                  <h3 class="text-slate-200 font-medium h-[24px] leading-[24px] m-0 overflow-hidden whitespace-nowrap text-ellipsis">E-Commerce Dashboard</h3>
                  <p class="text-slate-400 text-sm h-[48px] leading-[24px] m-0 overflow-hidden" style="margin-bottom: 0;">A full-stack analytics dashboard for online retailers featuring real-time data visualization.</p>
                </div>
                
                <div class="bg-sidebar-bg border border-border-color rounded-lg p-[23px] h-[144px] box-border hover:border-slate-500 transition-colors cursor-pointer group">
                  <div class="flex items-center justify-between h-[24px] mb-[24px]">
                    <span class="text-green-400 font-mono text-sm">open-source</span>
                    <span class="material-symbols-outlined text-slate-500 group-hover:text-white transition-colors">arrow_outward</span>
                  </div>
                  <h3 class="text-slate-200 font-medium h-[24px] leading-[24px] m-0 overflow-hidden whitespace-nowrap text-ellipsis">React-Grid-System</h3>
                  <p class="text-slate-400 text-sm h-[48px] leading-[24px] m-0 overflow-hidden" style="margin-bottom: 0;">Lightweight responsive grid component library downloaded 10k+ times on NPM.</p>
                </div>
              </div>
              
              <h2>📫 Connect</h2>
              <p>
                Feel free to reach out for collaborations or just a friendly hello.
              </p>
              
              <div class="flex gap-4 mb-6 font-mono text-sm h-[24px]">
                <a class="flex items-center gap-2 text-slate-400 hover:text-white transition-colors h-[24px]" href="#">
                  <span class="material-symbols-outlined text-base">mail</span>
                  hello@alexchen.dev
                </a>
                <a class="flex items-center gap-2 text-slate-400 hover:text-white transition-colors h-[24px]" href="#">
                  <span class="material-symbols-outlined text-base">link</span>
                  github.com/alex
                </a>
                <a class="flex items-center gap-2 text-slate-400 hover:text-white transition-colors h-[24px]" href="#">
                  <span class="material-symbols-outlined text-base">group</span>
                  linkedin.com/in/alex
                </a>
              </div>
            </template>
            <template v-else-if="activeFileId === 'resume.pdf'">
              <div class="flex flex-col items-center justify-center py-20 text-slate-400">
                <span class="material-symbols-outlined text-6xl mb-4 opacity-50">picture_as_pdf</span>
                <p>Loading PDF viewer for {{ activeFileId }}...</p>
              </div>
            </template>
            <template v-else-if="activeFileId">
              <div class="flex flex-col py-10 text-slate-400">
                <p class="font-mono text-sm opacity-50 mb-2">// Contents of {{ activeFileId }}</p>
                <p>Coming soon...</p>
              </div>
            </template>
            <template v-else>
              <div class="flex flex-col items-center justify-center py-32 text-slate-500 h-full">
                <span class="material-symbols-outlined text-6xl mb-6 opacity-20">code</span>
                <p class="text-xl font-light tracking-wide opacity-50">Select a file from the explorer to view it</p>
                
                <div class="grid grid-cols-2 gap-x-12 gap-y-4 mt-12 text-sm font-mono opacity-40">
                  <div class="flex justify-between w-48"><span class="mr-4">Show All Commands</span><span>Ctrl+Shift+P</span></div>
                  <div class="flex justify-between w-48"><span class="mr-4">Go to File</span><span>Ctrl+P</span></div>
                  <div class="flex justify-between w-48"><span class="mr-4">Find in Files</span><span>Ctrl+Shift+F</span></div>
                  <div class="flex justify-between w-48"><span class="mr-4">Toggle Terminal</span><span>Ctrl+`</span></div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
      
      <div class="absolute right-0 top-0 bottom-0 w-3 bg-transparent hover:bg-white/5 z-10 hidden md:block">
        <div class="w-full bg-slate-600/30 h-16 mt-12 rounded-full"></div>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { useIDEState } from '../../../composables/useIDEState'

const { openFiles, activeFileId, openFile, closeFile, reorderFiles } = useIDEState()

const tabsContainer = ref<HTMLElement | null>(null)
const contentContainer = ref<HTMLElement | null>(null)
const draggingIndex = ref<number | null>(null)
const startX = ref(0)
const dragOffset = ref(0)
let isAnimatingSwap = false

const lineCount = ref(25)
let observer: ResizeObserver | null = null

const updateLineCount = () => {
  if (contentContainer.value) {
    const height = contentContainer.value.scrollHeight
    lineCount.value = Math.max(25, Math.ceil(height / 24))
  }
}

onMounted(() => {
  observer = new ResizeObserver(() => {
    updateLineCount()
  })
  if (contentContainer.value) {
    observer.observe(contentContainer.value)
    setTimeout(updateLineCount, 50)
  }
})

watch(activeFileId, () => {
  nextTick(() => {
    updateLineCount()
  })
})

const onMouseDown = (e: MouseEvent, file: any, index: number) => {
  if (e.button !== 0) return // Only left click
  if ((e.target as HTMLElement).closest('.close-btn')) return
  
  openFile(file)
  
  draggingIndex.value = index
  startX.value = e.clientX
  dragOffset.value = 0
  
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

const onMouseMove = async (e: MouseEvent) => {
  if (draggingIndex.value === null || isAnimatingSwap) return
  
  dragOffset.value = e.clientX - startX.value
  
  if (!tabsContainer.value) return
  
  const tabs = Array.from(tabsContainer.value.children) as HTMLElement[]
  const draggingTab = tabs[draggingIndex.value]
  if (!draggingTab) return
  
  const draggingRect = draggingTab.getBoundingClientRect()
  const draggingCenter = draggingRect.left + draggingRect.width / 2
  
  if (dragOffset.value > 0 && draggingIndex.value < tabs.length - 1) {
    const nextTab = tabs[draggingIndex.value + 1]
    if (!nextTab) return
    const nextRect = nextTab.getBoundingClientRect()
    const nextCenter = nextRect.left + nextRect.width / 2
    
    if (draggingCenter > nextCenter) {
      isAnimatingSwap = true
      const oldIndex = draggingIndex.value
      const newIndex = oldIndex + 1
      
      reorderFiles(oldIndex, newIndex)
      
      startX.value += nextRect.width
      dragOffset.value = e.clientX - startX.value
      draggingIndex.value = newIndex
      
      await nextTick()
      isAnimatingSwap = false
    }
  } else if (dragOffset.value < 0 && draggingIndex.value > 0) {
    const prevTab = tabs[draggingIndex.value - 1]
    if (!prevTab) return
    const prevRect = prevTab.getBoundingClientRect()
    const prevCenter = prevRect.left + prevRect.width / 2
    
    if (draggingCenter < prevCenter) {
      isAnimatingSwap = true
      const oldIndex = draggingIndex.value
      const newIndex = oldIndex - 1
      
      reorderFiles(oldIndex, newIndex)
      
      startX.value -= prevRect.width
      dragOffset.value = e.clientX - startX.value
      draggingIndex.value = newIndex
      
      await nextTick()
      isAnimatingSwap = false
    }
  }
}

const onMouseUp = () => {
  if (draggingIndex.value !== null) {
    draggingIndex.value = null
    dragOffset.value = 0
  }
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
}

onBeforeUnmount(() => {
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
})
</script>

<style scoped>
.markdown-content { font-size: 16px; line-height: 24px; padding-bottom: 24px; min-height: 100%; }
.markdown-content h1 { font-size: 36px; line-height: 48px; margin-bottom: 24px; margin-top: 0; font-weight: 700; color: #e6edf3; }
.markdown-content h2 { font-size: 24px; line-height: 24px; margin-top: 48px; margin-bottom: 24px; font-weight: 600; color: #e6edf3; border-bottom: 1px solid #30363d; padding-bottom: 23px; }
.markdown-content p { margin-bottom: 24px; margin-top: 0; color: #c9d1d9; }
.markdown-content a { color: #58a6ff; text-decoration: none; }
.markdown-content a:hover { text-decoration: underline; }
.markdown-content ul { list-style-type: none; margin-bottom: 24px; margin-top: 0; color: #c9d1d9; }
.markdown-content li { margin-bottom: 0; line-height: 24px; }
.markdown-content code { background-color: rgba(110, 118, 129, 0.4); padding: 2px 4px; border-radius: 6px; font-family: 'JetBrains Mono', monospace; font-size: 85%; }
.markdown-content pre { background-color: #161b22; padding: 24px; border-radius: 6px; overflow-x: auto; margin-bottom: 24px; margin-top: 0; }
.markdown-content pre code { background-color: transparent; padding: 0; }
</style>
