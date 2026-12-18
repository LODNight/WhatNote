<script lang="ts">
  import {
    ALL_STUDY_LESSONS,
    STUDY_TRACKS,
    getTrackById,
    type StudyLesson,
    type StudyTrack
  } from '../../lib/study-roadmap';
  import SkillTree3D from './SkillTree3D.svelte';
  import LessonReel from './LessonReel.svelte';
  import LessonDetailView from './LessonDetailView.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  const STORAGE_KEY = 'whatnote_study_roadmap_progress_v2';

  interface StoredStudyData {
    completed: Record<string, boolean>;
    notes: Record<string, string>;
  }

  const initialData = ((): StoredStudyData => {
    if (typeof window === 'undefined') return { completed: {}, notes: {} };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredStudyData;
        return {
          completed: parsed.completed ?? {},
          notes: parsed.notes ?? {}
        };
      }
    } catch {
      // ignore
    }
    return { completed: {}, notes: {} };
  })();

  let completed = $state<Record<string, boolean>>(initialData.completed);
  let notes = $state<Record<string, string>>(initialData.notes);

  // 3-tier navigation:
  // 1) activeTrackId === null && activeLesson === null -> 3D Organic Root Skill Tree
  // 2) activeTrackId !== null && activeLesson === null -> Zoomed Branch + Vertical Lesson Reel
  // 3) activeLesson !== null -> Full Individual Lesson Detail View
  let activeTrackId = $state<string | null>(null);
  let activeLesson = $state<StudyLesson | null>(null);

  const activeTrack = $derived<StudyTrack | null>(
    activeTrackId ? getTrackById(activeTrackId) ?? null : null
  );

  const totalLessons = ALL_STUDY_LESSONS.length;
  const completedCount = $derived(
    ALL_STUDY_LESSONS.filter((l) => completed[l.id]).length
  );
  const overallPercent = $derived(
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0
  );

  function saveState() {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed, notes }));
  }

  function handleSelectTrack(track: StudyTrack) {
    activeTrackId = track.id;
    activeLesson = null;
  }

  function handleOpenLesson(lesson: StudyLesson) {
    activeTrackId = lesson.trackId;
    activeLesson = lesson;
  }

  function handleToggleComplete(lessonId: string) {
    completed = { ...completed, [lessonId]: !completed[lessonId] };
    saveState();
    onNotify?.(completed[lessonId] ? 'Đã đánh dấu hoàn thành bài học!' : 'Đã bỏ đánh dấu hoàn thành.');
  }

  function handleSaveLessonNote(lessonId: string, text: string) {
    notes = { ...notes, [lessonId]: text };
    saveState();
    onNotify?.('Đã lưu ghi chú bài học.');
  }

  function getNextLesson(current: StudyLesson): StudyLesson | null {
    const idx = ALL_STUDY_LESSONS.findIndex((l) => l.id === current.id);
    if (idx >= 0 && idx + 1 < ALL_STUDY_LESSONS.length) {
      return ALL_STUDY_LESSONS[idx + 1];
    }
    return null;
  }
</script>

<div class="study-shell">
  {#if activeLesson && activeTrack}
    {@const nextLesson = getNextLesson(activeLesson)}
    <LessonDetailView
      track={activeTrack}
      lesson={activeLesson}
      isCompleted={Boolean(completed[activeLesson.id])}
      noteText={notes[activeLesson.id] ?? ''}
      hasNext={Boolean(nextLesson)}
      onToggleComplete={() => activeLesson && handleToggleComplete(activeLesson.id)}
      onSaveNote={(val) => activeLesson && handleSaveLessonNote(activeLesson.id, val)}
      onBackToReel={() => (activeLesson = null)}
      onBackToTree={() => {
        activeLesson = null;
        activeTrackId = null;
      }}
      onNextLesson={() => nextLesson && handleOpenLesson(nextLesson)}
    />
  {:else}
    <!-- Top Study Roadmap Header -->
    <section class="study-header">
      <div>
        <span class="wn-badge note-sky">Nhánh Study · Roadmap Lập trình Web & BA</span>
        <h1>Cây Kỹ Năng Kiến Thức Web</h1>
        <p class="sub">
          Cuộn chuột để đi dọc rễ cây {STUDY_TRACKS.length} chặng · Bấm vào bất kỳ chặng nào để zoom vào nhánh và lăn cuộn băng chọn bài học.
        </p>
      </div>

      <div class="wn-sticky note-yellow overall-box">
        <div class="prog-row">
          <span>Tiến độ toàn lộ trình</span>
          <strong class="font-mono">{completedCount}/{totalLessons} bài ({overallPercent}%)</strong>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width: {overallPercent}%"></div>
        </div>
      </div>
    </section>

    <!-- Single Shared Three.js Root Skill Tree + Zoomed Lesson Reel Overlay -->
    <div class="tree-stage-container">
      <SkillTree3D
        {activeTrackId}
        paused={Boolean(activeLesson)}
        completedLessons={completed}
        onSelectTrack={handleSelectTrack}
      />

      {#if activeTrack}
        <LessonReel
          track={activeTrack}
          completedLessons={completed}
          onOpenLesson={handleOpenLesson}
          onBackToTree={() => (activeTrackId = null)}
        />
      {/if}
    </div>

    <!-- Quick Accessible Track Index Below the 3D Tree -->
    <section class="track-quick-strip" aria-label="Danh sách {STUDY_TRACKS.length} chặng học">
      {#each STUDY_TRACKS as track}
        {@const done = track.lessons.filter((l) => completed[l.id]).length}
        <button
          type="button"
          class="wn-btn wn-btn-sm"
          class:wn-btn-primary={activeTrackId === track.id}
          onclick={() => handleSelectTrack(track)}
          data-testid="quick-track-{track.index}"
        >
          <span class="strip-dot" style="background: {track.color};"></span>
          <span>Chặng {track.index}: {track.title.replace(/^Chặng \d+:\s*/, '')}</span>
          <span class="font-mono">({done}/{track.lessons.length})</span>
        </button>
      {/each}
    </section>
  {/if}
</div>

<style>
  .study-shell {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .study-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .study-header h1 {
    font-size: clamp(1.9rem, 3.2vw, 2.5rem);
    margin-top: 0.4rem;
  }

  .sub {
    margin: 0.25rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  .overall-box {
    min-width: 270px;
    padding: 0.85rem 1.05rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .prog-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.84rem;
    gap: 0.75rem;
  }

  .bar-track {
    height: 10px;
    background: #FFFFFF;
    border: 1.5px solid var(--ink);
    border-radius: 99px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    background: var(--accent);
    transition: width 220ms ease;
  }

  .tree-stage-container {
    position: relative;
    width: 100%;
  }

  .track-quick-strip {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .strip-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    border: 1px solid #18181B;
    display: inline-block;
  }
</style>
