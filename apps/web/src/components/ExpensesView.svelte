<script lang="ts">
  import {
    EXPENSE_CATEGORIES,
    INCOME_CATEGORIES,
    formatVnd,
    getMonthKey,
    getTodayIso,
    summarizeMonthTransactions,
    type Transaction,
    type TransactionType
  } from '@whatnote/shared';
  import {
    buildBackupBundle,
    createTransaction,
    importBackupBundle,
    listActiveTransactions,
    softDeleteTransaction,
    updateTransaction
  } from '../lib/db';
  import ModalDialog from './ModalDialog.svelte';

  let { onNotify }: { onNotify?: (msg: string) => void } = $props();

  let transactions = $state<Transaction[]>([]);
  let selectedMonth = $state(getMonthKey(getTodayIso()));
  let filterType = $state<'all' | TransactionType>('all');
  let filterCategory = $state<string>('all');

  // Dialog + Form state
  let modalOpen = $state(false);
  let editingId = $state<string | null>(null);
  let formType = $state<TransactionType>('expense');
  let formAmount = $state<string>('');
  let formCategory = $state<string>(EXPENSE_CATEGORIES[0]);
  let formDate = $state<string>(getTodayIso());
  let formNote = $state<string>('');
  let formError = $state<string>('');

  let fileInputEl = $state<HTMLInputElement | null>(null);

  const categoriesForForm = $derived(
    formType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
  );

  const summary = $derived(summarizeMonthTransactions(transactions, selectedMonth));

  const monthTransactions = $derived(
    transactions.filter((t) => {
      if (getMonthKey(t.date) !== selectedMonth) return false;
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterCategory !== 'all' && t.category !== filterCategory) return false;
      return true;
    })
  );

  const allCategoriesInMonth = $derived(
    Array.from(
      new Set(
        transactions
          .filter((t) => getMonthKey(t.date) === selectedMonth)
          .map((t) => t.category)
      )
    ).sort((a, b) => a.localeCompare(b, 'vi'))
  );

  async function loadData() {
    transactions = await listActiveTransactions();
  }

  $effect(() => {
    void loadData();
  });

  function switchFormType(next: TransactionType) {
    formType = next;
    const list = next === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!(list as readonly string[]).includes(formCategory)) {
      formCategory = list[0];
    }
  }

  function resetForm() {
    editingId = null;
    formType = 'expense';
    formAmount = '';
    formCategory = EXPENSE_CATEGORIES[0];
    formDate = getTodayIso();
    formNote = '';
    formError = '';
  }

  function openCreateModal() {
    resetForm();
    modalOpen = true;
  }

  function startEdit(tx: Transaction) {
    editingId = tx.id;
    formType = tx.type;
    formAmount = String(tx.amount);
    formCategory = tx.category;
    formDate = tx.date;
    formNote = tx.note;
    formError = '';
    modalOpen = true;
  }

  function closeModal() {
    modalOpen = false;
    resetForm();
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    formError = '';
    const cleaned = Number(String(formAmount).replace(/[^\d]/g, ''));
    if (!Number.isInteger(cleaned) || cleaned <= 0) {
      formError = 'Vui lòng nhập số tiền VND nguyên dương (ví dụ: 45000).';
      return;
    }

    try {
      if (editingId) {
        await updateTransaction(editingId, {
          type: formType,
          amount: cleaned,
          category: formCategory,
          date: formDate,
          note: formNote
        });
        onNotify?.('Đã cập nhật khoản thu/chi.');
      } else {
        await createTransaction({
          type: formType,
          amount: cleaned,
          category: formCategory,
          date: formDate,
          note: formNote
        });
        selectedMonth = getMonthKey(formDate);
        onNotify?.('Đã thêm khoản mới.');
      }
      closeModal();
      await loadData();
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Không thể lưu khoản này.';
    }
  }

  async function handleDelete(tx: Transaction) {
    await softDeleteTransaction(tx.id);
    if (editingId === tx.id) closeModal();
    await loadData();
    onNotify?.(`Đã xóa "${tx.category}" (${formatVnd(tx.amount)}).`);
  }

  async function handleExportBackup() {
    const bundle = await buildBackupBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `whatnote-backup-${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Đã xuất file sao lưu JSON.');
  }

  async function handleImportChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await importBackupBundle(parsed);
      await loadData();
      onNotify?.(
        `Đã nhập sao lưu: ${res.transactions} chi tiêu, ${res.tasks} việc, ${res.goals} mục tiêu.`
      );
    } catch (err) {
      onNotify?.(
        `File sao lưu không hợp lệ: ${err instanceof Error ? err.message : 'Lỗi đọc JSON'}`
      );
    } finally {
      input.value = '';
    }
  }
</script>

<div class="expenses-page">
  <div class="section-bar">
    <div>
      <h1>Chi tiêu cá nhân</h1>
      <p class="sub">Ghi thu chi bằng VND nguyên, lưu trên trình duyệt (IndexedDB).</p>
    </div>

    <div class="bar-controls">
      <label class="month-picker">
        <span>Tháng:</span>
        <input type="month" class="wn-input" bind:value={selectedMonth} aria-label="Chọn tháng" />
      </label>
      <button type="button" class="wn-btn wn-btn-sm" onclick={handleExportBackup}>
        ↓ Xuất sao lưu
      </button>
      <button type="button" class="wn-btn wn-btn-sm" onclick={() => fileInputEl?.click()}>
        ↑ Nhập sao lưu
      </button>
      <button
        type="button"
        class="wn-btn wn-btn-primary wn-btn-sm"
        onclick={openCreateModal}
        data-testid="btn-open-tx-modal"
      >
        + Ghi khoản mới
      </button>
      <input
        bind:this={fileInputEl}
        type="file"
        accept="application/json,.json"
        class="sr-only"
        onchange={handleImportChange}
      />
    </div>
  </div>

  <!-- Monthly Summary Cards -->
  <section class="summary-grid" aria-label="Tổng hợp tháng">
    <div class="wn-sticky note-mint stat-card">
      <div class="stat-label">Tổng thu ({selectedMonth})</div>
      <div class="stat-value income" data-testid="summary-income">{formatVnd(summary.totalIncome)}</div>
    </div>
    <div class="wn-sticky note-rose stat-card">
      <div class="stat-label">Tổng chi ({selectedMonth})</div>
      <div class="stat-value expense" data-testid="summary-expense">{formatVnd(summary.totalExpense)}</div>
    </div>
    <div class="wn-sticky note-yellow stat-card">
      <div class="stat-label">Còn lại ({summary.count} khoản)</div>
      <div class="stat-value" class:negative={summary.balance < 0} data-testid="summary-balance">
        {formatVnd(summary.balance)}
      </div>
    </div>
  </section>

  <div class="expenses-content" class:has-breakdown={summary.expenseByCategory.length > 0}>
    <!-- Transaction List -->
    <section class="wn-card list-card">
      <div class="list-header">
        <h2>Lịch sử tháng {selectedMonth}</h2>
        <div class="list-filters">
          <select class="wn-select" bind:value={filterType} aria-label="Lọc theo loại">
            <option value="all">Tất cả loại</option>
            <option value="expense">Chỉ chi</option>
            <option value="income">Chỉ thu</option>
          </select>
          <select class="wn-select" bind:value={filterCategory} aria-label="Lọc theo danh mục">
            <option value="all">Tất cả danh mục</option>
            {#each allCategoriesInMonth as cat}
              <option value={cat}>{cat}</option>
            {/each}
          </select>
        </div>
      </div>

      {#if monthTransactions.length === 0}
        <div class="empty-box">
          Chưa có khoản thu/chi nào trong tháng <strong>{selectedMonth}</strong>. Bấm <strong>+ Ghi khoản mới</strong> để thêm.
        </div>
      {:else}
        <div class="tx-list">
          {#each monthTransactions as tx (tx.id)}
            <article class="tx-row" data-testid="tx-row">
              <div class="tx-main">
                <div class="tx-top">
                  <span class="wn-badge {tx.type === 'income' ? 'wn-badge-local' : 'note-peach'}">
                    {tx.category}
                  </span>
                  <span class="tx-date font-mono">{tx.date}</span>
                </div>
                {#if tx.note}
                  <div class="tx-note">{tx.note}</div>
                {/if}
              </div>

              <div class="tx-right">
                <div class="tx-amount font-mono" class:income={tx.type === 'income'} class:expense={tx.type === 'expense'}>
                  {tx.type === 'income' ? '+' : '-'}{formatVnd(tx.amount)}
                </div>
                <div class="tx-actions">
                  <button type="button" class="wn-btn wn-btn-sm wn-btn-ghost" onclick={() => startEdit(tx)}>
                    Sửa
                  </button>
                  <button type="button" class="wn-btn wn-btn-sm wn-btn-danger" onclick={() => handleDelete(tx)}>
                    Xóa
                  </button>
                </div>
              </div>
            </article>
          {/each}
        </div>
      {/if}
    </section>

    {#if summary.expenseByCategory.length > 0}
      <section class="wn-card breakdown-card">
        <h3>Phân bổ chi tiêu tháng {selectedMonth}</h3>
        <div class="breakdown-list">
          {#each summary.expenseByCategory as item}
            <div class="breakdown-row">
              <div class="breakdown-head">
                <span>{item.category}</span>
                <span class="font-mono">{formatVnd(item.amount)} ({item.percent}%)</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width: {item.percent}%"></div>
              </div>
            </div>
          {/each}
        </div>
      </section>
    {/if}
  </div>
</div>

<ModalDialog
  open={modalOpen}
  title={editingId ? 'Sửa khoản thu / chi' : 'Ghi khoản mới'}
  onClose={closeModal}
>
  <form onsubmit={handleSubmit}>
    <div class="type-toggle" role="group" aria-label="Loại giao dịch">
      <button
        type="button"
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={formType === 'expense'}
        onclick={() => switchFormType('expense')}
      >
        Chi tiêu
      </button>
      <button
        type="button"
        class="wn-btn wn-btn-sm"
        class:wn-btn-primary={formType === 'income'}
        onclick={() => switchFormType('income')}
      >
        Thu nhập
      </button>
    </div>

    <div class="field">
      <label class="wn-label" for="txAmount">Số tiền (VND)</label>
      <input
        id="txAmount"
        type="number"
        min="1"
        step="1"
        inputmode="numeric"
        class="wn-input font-mono"
        placeholder="45000"
        bind:value={formAmount}
        required
      />
    </div>

    <div class="field-row">
      <div class="field">
        <label class="wn-label" for="txCategory">Danh mục</label>
        <select id="txCategory" class="wn-select" bind:value={formCategory}>
          {#each categoriesForForm as cat}
            <option value={cat}>{cat}</option>
          {/each}
        </select>
      </div>
      <div class="field">
        <label class="wn-label" for="txDate">Ngày</label>
        <input id="txDate" type="date" class="wn-input" bind:value={formDate} required />
      </div>
    </div>

    <div class="field">
      <label class="wn-label" for="txNote">Ghi chú</label>
      <input
        id="txNote"
        type="text"
        class="wn-input"
        placeholder="Ví dụ: Cơm trưa, cà phê..."
        bind:value={formNote}
      />
    </div>

    {#if formError}
      <div class="form-error">{formError}</div>
    {/if}

    <div class="form-actions">
      <button type="submit" class="wn-btn wn-btn-primary" data-testid="btn-save-tx">
        {editingId ? 'Lưu thay đổi' : '+ Thêm khoản'}
      </button>
      <button type="button" class="wn-btn wn-btn-ghost" onclick={closeModal}>Hủy</button>
    </div>
  </form>
</ModalDialog>

<style>
  .section-bar {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 1.25rem;
  }

  .section-bar h1 {
    font-size: 2.1rem;
  }

  .sub {
    margin: 0.2rem 0 0;
    color: var(--ink-secondary);
    font-size: 0.92rem;
  }

  .bar-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .month-picker {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.88rem;
    font-weight: 600;
  }

  .month-picker .wn-input {
    width: auto;
    padding: 0.35rem 0.6rem;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  .stat-card {
    padding: 1rem 1.15rem;
  }

  .stat-label {
    font-size: 0.84rem;
    color: var(--ink-secondary);
    font-weight: 600;
  }

  .stat-value {
    font-family: var(--font-mono);
    font-size: 1.4rem;
    font-weight: 700;
    margin-top: 0.25rem;
  }

  .income { color: var(--success-ink); }
  .expense, .negative { color: var(--danger-ink); }

  .expenses-content {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.25rem;
    align-items: start;
  }

  .expenses-content.has-breakdown {
    grid-template-columns: 1.45fr minmax(260px, 340px);
  }

  @media (max-width: 860px) {
    .expenses-content.has-breakdown {
      grid-template-columns: 1fr;
    }
  }

  .list-card h2, .breakdown-card h3 {
    font-size: 1.4rem;
    margin-bottom: 0.85rem;
  }

  .type-toggle {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    margin-bottom: 0.9rem;
  }

  .field {
    margin-bottom: 0.75rem;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1.35fr 1fr;
    gap: 0.65rem;
    align-items: end;
  }

  .form-error {
    color: var(--danger-ink);
    background: var(--danger-bg);
    border: 1px solid var(--danger-border);
    padding: 0.5rem 0.7rem;
    border-radius: var(--radius-sketch-sm);
    font-size: 0.85rem;
    margin-bottom: 0.75rem;
  }

  .form-actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
    margin-top: 0.25rem;
  }

  .breakdown-list {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }

  .breakdown-head {
    display: flex;
    justify-content: space-between;
    font-size: 0.85rem;
    margin-bottom: 0.25rem;
  }

  .bar-track {
    height: 9px;
    background: var(--paper-subtle);
    border: 1px solid var(--ink);
    border-radius: 99px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    background: var(--accent);
  }

  .list-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 0.9rem;
  }

  .list-header h2 {
    margin-bottom: 0;
  }

  .list-filters {
    display: flex;
    gap: 0.5rem;
  }

  .list-filters .wn-select {
    width: auto;
    padding: 0.35rem 0.65rem;
    font-size: 0.84rem;
  }

  .empty-box {
    text-align: center;
    padding: 2.25rem 1rem;
    color: var(--ink-secondary);
    border: 1.5px dashed var(--line-dashed);
    border-radius: var(--radius-sketch-sm);
  }

  .tx-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .tx-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 0.9rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius-sketch-sm);
    background: var(--paper);
  }

  .tx-row:hover {
    border-color: var(--ink);
  }

  .tx-top {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .tx-date {
    font-size: 0.8rem;
    color: var(--ink-faint);
  }

  .tx-note {
    font-size: 0.9rem;
    margin-top: 0.3rem;
    color: var(--ink);
  }

  .tx-right {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.35rem;
    flex-shrink: 0;
  }

  .tx-amount {
    font-weight: 700;
    font-size: 1rem;
  }

  .tx-actions {
    display: flex;
    gap: 0.35rem;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
  }
</style>
