/**
 * dsh-session-bin — Client half.
 *
 * Two surfaces, one operation set:
 *   - a "…" menu row on every Session row (physical delete, into the recycle bin)
 *   - a Settings page that lists the bin and restores / purges entries
 */
window.__ModuleLoader__.load({
  id: '@jingmei2/dsh-session-bin',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    // The Host's own menu row, resolved through the loader's baseline module
    // table: the row then inherits the shipped height, padding, icon metrics
    // and hover treatment instead of imitating them. A composition without the
    // primitive falls back to a plain button with the same semantics.
    let primitives = null;
    try {
      primitives = require('@deepseek-ai/dsh-client-ui-primitives');
    } catch {
      primitives = null;
    }

    const API = '/api/session-trash';
    const CHANGE_EVENT = '@jingmei2/dsh-session-bin:changed';

    /* ------------------------------------------------------------ locale */

    const STRINGS = {
      zh: {
        menuDelete: '彻底删除…',
        settingsLabel: '会话回收站',
        settingsHint: '被删除的会话日志暂存在这里。恢复后回到原工作区和原位置。',
        empty: '回收站是空的。',
        refresh: '刷新',
        emptyBin: '清空回收站',
        confirmEmpty: '确认清空',
        cancel: '取消',
        loading: '读取中…',
        loadFailed: '读取回收站失败：{message}',
        retry: '重试',
        restore: '恢复',
        purge: '彻底删除',
        confirmPurge: '确认删除',
        restoring: '恢复中…',
        purging: '删除中…',
        unknownTitle: '（无标题会话）',
        unknownWorkspace: '未知工作区',
        subagents: '含 {count} 个子代理会话',
        incomplete: '元数据缺失，只能彻底删除',
        trashedAt: '{time} 移入',
        deleted: '已移入回收站',
        dialogTitle: '彻底删除会话？',
        dialogBody: '「{title}」的会话日志（含所有子代理会话）会移入回收站，并从工作区列表里隐藏。可以在「设置 → 会话回收站」恢复。',
        dialogLoaded: '这个会话仍在你当前的 DSH 实例里加载着（切换会话并不会释放它）。它的日志会移入回收站并从列表隐藏，但那个已打开的标签页不会自己关掉——记得手动关掉它。',
        dialogRunning: '该会话正在生成回复，请先停止（或等这一轮结束）再删除。',
        dialogError: '删除失败：{message}',
        trashBusy: '正在移入回收站…',
        trashAction: '移入回收站',
        restoreFailed: '恢复失败：{message}',
        purgeFailed: '删除失败：{message}',
        restored: '已恢复',
        purged: '已彻底删除',
        tabsBin: '回收站',
        tabsBatch: '批量清理',
        batchTitle: '批量清理会话',
        batchHint: '勾选后一次移入回收站；日志整份搬走，仍可在回收站恢复。正在生成回复的会话会被跳过。',
        selectAll: '全选',
        clearSelection: '清空选择',
        selectedCount: '已选 {count} 个',
        selectWorkspace: '全选本工作区',
        deselectWorkspace: '取消本工作区',
        batchEmpty: '没有可删除的会话。',
        batchTrash: '移入回收站',
        batchConfirm: '确认删除 {count} 个会话？',
        batchRunning: '正在移入 {count} 个…',
        batchDone: '已移入回收站 {count} 个',
        batchSkipped: '跳过 {count} 个',
        batchFailed: '批量删除失败：{message}',
        skipLive: '标签页还开着',
        skipRunning: '正在生成回复',
        skipNotFound: '日志已不存在',
        skipAlready: '已经在回收站里',
        skipArchive: '无法从列表隐藏',
        skipAlready: '已经在回收站里',
        skipAlready: '已经在回收站里了',
        skipAlready: '已在回收站里',
        skipAlready: '已在回收站里',
        skipAlready: '已在回收站里',
        skipAlready: '已经在回收站里了',
        skipConflict: '目标位置已有同名会话',
        skipBusy: '另一个删除正在进行',
        skipOther: '失败',
        archivedTag: '已归档',
        runningTag: '运行中',
        noWorkspace: '未分组',
        actionFailed: '操作失败：{message}',
        panelLabel: '会话分组',
        groupsHint: '把会话拖到左侧分组即可归类；拖动行本身可以调整顺序。分组只改变这里的整理方式，不会移动会话日志。',
        newGroup: '新建分组',
        groupNamePlaceholder: '分组名称',
        create: '创建',
        rename: '重命名',
        save: '保存',
        deleteGroup: '删除',
        confirmDeleteGroup: '确认删除',
        allSessions: '全部会话',
        ungroupedLabel: '未分组',
        untitledGroup: '（未命名分组）',
        searchPlaceholder: '搜索会话',
        emptyGroup: '这个分组还没有会话。把会话拖进来即可。',
        emptyAll: '还没有会话。',
        countTag: '{count}',
        workspaceSave: '保存到工作空间',
        workspaceSaveHint: '把这条会话归入它工作目录对应的工作区',
        workspaceSaved: '已保存到工作区「{title}」',
        workspaceCreated: '已新建工作区「{title}」并保存',
        moveMenu: '移入分组…',
        moveTitle: '移入分组',
        moveHint: '选一个分组，把「{title}」放进去。',
        hoverGroup: '分组：{name}',
        busyNote: '处理中…',
        openHint: '打开会话',
        panelLabel: '会话分组',
        groupsHint: '把会话拖到左侧分组即可归类；拖动行本身可以调整顺序。分组只是这里的整理方式，不会移动会话日志。',
        newGroup: '新建分组',
        groupNamePlaceholder: '分组名称',
        create: '创建',
        rename: '重命名',
        save: '保存',
        deleteGroup: '删除',
        confirmDeleteGroup: '确认删除',
        allSessions: '全部会话',
        ungroupedLabel: '未分组',
        untitledGroup: '（未命名分组）',
        searchPlaceholder: '搜索会话',
        emptyGroup: '这个分组还没有会话，把会话拖进来即可。',
        emptyAll: '还没有会话。',
        countTag: '{count} 个',
        workspaceSave: '保存到工作空间',
        workspaceSaveHint: '把这条会话归入它工作目录对应的那个工作区',
        workspaceSaved: '已保存到工作区「{title}」',
        workspaceCreated: '已新建工作区「{title}」并保存',
        moveMenu: '移动会话…',
        moveTitle: '移动会话',
        moveHint: '把「{title}」放进一个分组，或归入它工作目录所属的工作空间。',
        moveGroupSection: '分组',
        moveWorkspaceSection: '工作空间',
        moveWorkspaceNote: '工作空间由会话的工作目录决定，DSH 不允许把会话搬进另一个工作空间，所以这里只有它自己的那一个可以选。',
        workspaceCurrent: '当前工作空间：{title}',
        workspaceNone: '这个会话还不属于任何工作空间。',
        workspaceAttach: '加入工作空间「{title}」',
        workspaceAttachCreate: '新建工作空间「{title}」并加入',
        workspaceAttachHint: '它的工作目录就是这个路径',
        workspaceLocked: '工作空间由工作目录决定，不能直接把会话搬到这里',
        workspaceNoCwd: '读不到这个会话的工作目录，无法归入工作空间。',
        moveGroupHint: '分组是你自己建的整理方式，和它在哪里、归哪个工作空间无关。',
        hoverGroup: '分组：{name}',
        busyNote: '处理中…',
        openHint: '打开会话',
      },
      en: {
        menuDelete: 'Delete permanently…',
        settingsLabel: 'Session recycle bin',
        settingsHint: 'Deleted Session logs wait here. Restoring puts one back in its workspace and its original position.',
        empty: 'The recycle bin is empty.',
        refresh: 'Refresh',
        emptyBin: 'Empty bin',
        confirmEmpty: 'Empty it',
        cancel: 'Cancel',
        loading: 'Loading…',
        loadFailed: 'Could not read the recycle bin: {message}',
        retry: 'Retry',
        restore: 'Restore',
        purge: 'Delete permanently',
        confirmPurge: 'Delete it',
        restoring: 'Restoring…',
        purging: 'Deleting…',
        unknownTitle: '(untitled Session)',
        unknownWorkspace: 'Unknown workspace',
        subagents: '{count} subagent Sessions included',
        incomplete: 'Metadata is missing; this entry can only be deleted permanently',
        trashedAt: 'moved {time}',
        deleted: 'Moved to the recycle bin',
        dialogTitle: 'Delete this Session permanently?',
        dialogBody: 'The Session log for “{title}” (including its subagent Sessions) moves into the recycle bin and is hidden from the workspace list. Restore it under Settings → Session recycle bin.',
        dialogLoaded: 'This Session is still loaded in the running app (switching away does not release it). Its log moves into the recycle bin and the row disappears, but that open tab does not close itself — close it by hand.',
        dialogRunning: 'This Session is generating a reply. Stop it, or wait for the turn to finish, before deleting.',
        dialogError: 'Delete failed: {message}',
        trashBusy: 'Moving to the recycle bin…',
        trashAction: 'Move to recycle bin',
        restoreFailed: 'Restore failed: {message}',
        purgeFailed: 'Delete failed: {message}',
        restored: 'Restored',
        purged: 'Deleted permanently',
        tabsBin: 'Recycle bin',
        tabsBatch: 'Batch cleanup',
        batchTitle: 'Batch cleanup',
        batchHint: 'Check Sessions and move them to the recycle bin in one go. The whole log moves and can still be restored. Sessions generating a reply are skipped.',
        selectAll: 'Select all',
        clearSelection: 'Clear selection',
        selectedCount: '{count} selected',
        selectWorkspace: 'Select this workspace',
        deselectWorkspace: 'Deselect this workspace',
        batchEmpty: 'No Sessions can be removed.',
        batchTrash: 'Move to recycle bin',
        batchConfirm: 'Delete {count} Sessions?',
        batchRunning: 'Moving {count}…',
        batchDone: 'Moved {count} to the recycle bin',
        batchSkipped: '{count} skipped',
        batchFailed: 'Batch delete failed: {message}',
        skipLive: 'its tab is still open',
        skipRunning: 'it is generating a reply',
        skipNotFound: 'the log is already gone',
        skipAlready: 'already in the recycle bin',
        skipArchive: 'could not be hidden from the list',
        skipAlready: 'it is already in the recycle bin',
        skipAlready: 'already in the recycle bin',
        skipAlready: 'already in the recycle bin',
        skipAlready: 'already in the recycle bin',
        skipAlready: 'already in the recycle bin',
        skipConflict: 'a Session with that name already exists there',
        skipBusy: 'another delete is running',
        skipOther: 'failed',
        archivedTag: 'archived',
        runningTag: 'running',
        noWorkspace: 'Ungrouped',
        actionFailed: 'That did not work: {message}',
        panelLabel: 'Session groups',
        groupsHint: 'Drag a Session onto a group on the left to file it; drag rows to reorder. Groups only change how this page organises Sessions — no log is moved.',
        newGroup: 'New group',
        groupNamePlaceholder: 'Group name',
        create: 'Create',
        rename: 'Rename',
        save: 'Save',
        deleteGroup: 'Delete',
        confirmDeleteGroup: 'Delete it',
        allSessions: 'All Sessions',
        ungroupedLabel: 'Ungrouped',
        untitledGroup: '(untitled group)',
        searchPlaceholder: 'Search Sessions',
        emptyGroup: 'No Sessions in this group yet. Drag one in.',
        emptyAll: 'No Sessions yet.',
        countTag: '{count}',
        workspaceSave: 'Save to workspace',
        workspaceSaveHint: 'Account this Session in the workspace its working directory belongs to',
        workspaceSaved: 'Saved to the workspace “{title}”',
        workspaceCreated: 'Created the workspace “{title}” and saved it there',
        moveMenu: 'Move to group…',
        moveTitle: 'Move to group',
        moveHint: 'Pick a group for “{title}”.',
        hoverGroup: 'Group: {name}',
        busyNote: 'Working…',
        openHint: 'Open Session',
        panelLabel: 'Session groups',
        groupsHint: 'Drag a Session onto a group on the left to file it; drag a row to reorder. Groups only change how this panel is organised — no Session log is moved.',
        newGroup: 'New group',
        groupNamePlaceholder: 'Group name',
        create: 'Create',
        rename: 'Rename',
        save: 'Save',
        deleteGroup: 'Delete',
        confirmDeleteGroup: 'Delete it',
        allSessions: 'All Sessions',
        ungroupedLabel: 'Ungrouped',
        untitledGroup: '(untitled group)',
        searchPlaceholder: 'Search Sessions',
        emptyGroup: 'This group is empty. Drag a Session here.',
        emptyAll: 'No Sessions yet.',
        countTag: '{count}',
        workspaceSave: 'Save to workspace',
        workspaceSaveHint: 'File this Session into the workspace its working directory belongs to',
        workspaceSaved: 'Saved into workspace “{title}”',
        workspaceCreated: 'Created workspace “{title}” and saved it',
        moveMenu: 'Move Session…',
        moveTitle: 'Move Session',
        moveHint: 'Put “{title}” in a group, or into the workspace its working directory belongs to.',
        moveGroupSection: 'Groups',
        moveWorkspaceSection: 'Workspaces',
        moveWorkspaceNote: 'A workspace is decided by the Session working directory; the Harness refuses to move a Session into a workspace whose path differs, so only its own is selectable here.',
        workspaceCurrent: 'Current workspace: {title}',
        workspaceNone: 'This Session is not in any workspace yet.',
        workspaceAttach: 'Add to workspace “{title}”',
        workspaceAttachCreate: 'Create workspace “{title}” and add it',
        workspaceAttachHint: 'its working directory is that path',
        workspaceLocked: 'A workspace is decided by the working directory; the Session cannot be moved here',
        workspaceNoCwd: 'This Session has no readable working directory, so it cannot join a workspace.',
        moveGroupHint: 'Groups are your own filing, independent of where the Session runs or which workspace owns it.',
        hoverGroup: 'Group: {name}',
        busyNote: 'Working…',
        openHint: 'Open this Session',
      },
    };

    let localeCtx = null;
    let lang = 'zh';

    function pickLang(ctx) {
      try {
        const active = ctx?.locale?.getSnapshot?.()?.active;
        if (typeof active === 'string' && active.length > 0) return active.toLowerCase().startsWith('zh') ? 'zh' : 'en';
      } catch {
        /* fall through to the browser */
      }
      const nav = typeof navigator === 'object' && navigator ? String(navigator.language || '') : '';
      return nav.toLowerCase().startsWith('zh') ? 'zh' : 'en';
    }

    function tt(key, vars) {
      const dict = STRINGS[lang] || STRINGS.en;
      let text = dict[key] ?? STRINGS.en[key] ?? key;
      if (vars) {
        for (const name of Object.keys(vars)) text = text.split(`{${name}}`).join(String(vars[name]));
      }
      return text;
    }

    function useLocale() {
      const [, force] = React.useState(0);
      React.useEffect(() => {
        const ctx = localeCtx;
        let off;
        try {
          off = ctx?.locale?.subscribe?.(() => {
            lang = pickLang(ctx);
            force((value) => value + 1);
          });
        } catch {
          off = undefined;
        }
        return () => {
          if (typeof off === 'function') off();
        };
      }, []);
      return tt;
    }

    /* ---------------------------------------------------------------- api */

    function messageOf(error) {
      if (error instanceof Error) return error.message;
      return String(error);
    }

    async function call(op, payload) {
      let response;
      try {
        response = await fetch(API, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ op, ...(payload || {}) }),
        });
      } catch (error) {
        throw new Error(messageOf(error));
      }
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      if (!response.ok || !data || data.ok !== true) {
        const message = data?.error?.message || `HTTP ${response.status}`;
        const failure = new Error(message);
        failure.code = data?.error?.code;
        throw failure;
      }
      return data;
    }

    function announceChange() {
      try {
        window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
      } catch {
        /* non-fatal */
      }
    }

    /* --------------------------------------------------------------- style */

    const CSS = `
.dst-btn{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);
  color:var(--dsw-alias-label-primary);border-radius:6px;padding:4px 10px;font-size:12px;line-height:18px;
  cursor:pointer;font-family:inherit;transition:background .12s ease,border-color .12s ease}
.dst-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dst-btn:disabled{opacity:.55;cursor:default}
.dst-btn.danger{color:var(--dsw-alias-state-error-primary)}
.dst-btn.danger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-danger)}
.dst-btn.ghost{border-color:transparent;background:transparent}
.dst-menu-item{display:flex;align-items:center;gap:8px;width:100%;height:32px;box-sizing:border-box;
  padding:0 8px;border:0;border-radius:8px;background:transparent;text-align:left;font-family:inherit;
  font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);cursor:pointer}
.dst-menu-item:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dst-menu-item svg{width:14px;height:14px;flex:none}
.dst-page{display:flex;flex-direction:column;gap:12px;font-size:13px;color:var(--dsw-alias-label-primary)}
.dst-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dst-title{font-size:14px;font-weight:600;margin:0}
.dst-note{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dst-list{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);
  border-radius:10px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.dst-row{display:flex;align-items:center;gap:12px;padding:10px 12px;
  border-top:1px solid var(--dsw-alias-border-l1)}
.dst-row:first-child{border-top:0}
.dst-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.dst-name{font-size:13px;line-height:20px;font-weight:500;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;color:var(--dsw-alias-label-primary)}
.dst-meta{font-size:11.5px;line-height:18px;color:var(--dsw-alias-label-secondary);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dst-actions{display:flex;gap:6px;flex-shrink:0}
.dst-empty{padding:22px 12px;text-align:center;font-size:12.5px;color:var(--dsw-alias-label-secondary)}
.dst-error{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;margin:0}
.dst-warn{color:var(--dsw-alias-state-warn-primary);font-size:12px;line-height:18px;margin:0}
.dst-backdrop{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;
  background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.32));padding:16px}
.dst-dialog{width:min(420px,100%);box-sizing:border-box;background:var(--dsw-alias-bg-overlay);
  border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:18px;
  box-shadow:0 18px 48px rgba(0,0,0,.24);display:flex;flex-direction:column;gap:10px;
  color:var(--dsw-alias-label-primary);font-family:inherit}
.dst-dialog-title{font-size:14px;font-weight:600;margin:0;line-height:20px}
.dst-dialog-body{margin:0;font-size:12.5px;line-height:19px;color:var(--dsw-alias-label-secondary)}
.dst-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:2px}
.dst-tabs{display:flex;gap:4px;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dst-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);border-radius:6px;
  padding:4px 10px;font-size:12.5px;line-height:18px;cursor:pointer;font-family:inherit}
.dst-tab:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dst-tab.active{background:var(--dsw-alias-interactive-bg-active,var(--dsw-alias-interactive-bg-hover));
  color:var(--dsw-alias-label-primary);font-weight:600}
.dst-group{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;
  background:var(--dsw-alias-bg-layer-1);overflow:hidden;margin-bottom:10px}
.dst-group-head{display:flex;align-items:center;gap:8px;padding:7px 12px;
  background:var(--dsw-alias-bg-layer-2);font-size:12px;color:var(--dsw-alias-label-secondary)}
.dst-group-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-weight:600;color:var(--dsw-alias-label-primary)}
.dst-batch-row{display:flex;align-items:center;gap:10px;padding:7px 12px;cursor:pointer;
  border-top:1px solid var(--dsw-alias-border-l1);font-size:12.5px;line-height:20px}
.dst-batch-row:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dst-check{accent-color:var(--dsw-alias-brand-primary);width:14px;height:14px;flex-shrink:0;margin:0}
.dst-row-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dst-tag{flex-shrink:0;font-size:10.5px;line-height:17px;padding:0 6px;border-radius:999px;
  background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.dst-batch-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dst-batch-skip{margin:0;padding-left:18px;font-size:11.5px;line-height:18px;
  color:var(--dsw-alias-state-warn-primary)}
.dsg-layout{display:flex;gap:14px;align-items:flex-start;min-height:320px}
.dsg-side{width:196px;flex-shrink:0;display:flex;flex-direction:column;gap:3px}
.dsg-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.dsg-side-head{display:flex;align-items:center;gap:6px;font-size:11.5px;padding:2px 4px;
  color:var(--dsw-alias-label-secondary)}
.dsg-chip{display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:8px;cursor:pointer;
  font-size:12.5px;line-height:18px;border:1px solid transparent;position:relative}
.dsg-chip:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsg-chip.active{background:var(--dsw-alias-interactive-bg-active,var(--dsw-alias-interactive-bg-hover));
  border-color:var(--dsw-alias-border-l1);font-weight:600}
.dsg-chip.drop{outline:2px dashed var(--dsw-alias-brand-primary);outline-offset:-3px}
.dsg-dot{width:8px;height:8px;border-radius:999px;flex-shrink:0}
.dsg-chip-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsg-count{flex-shrink:0;font-size:10.5px;line-height:16px;padding:0 6px;border-radius:999px;
  background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.dsg-chip-actions{display:flex;gap:2px;flex-shrink:0;opacity:.45;transition:opacity .12s}
.dsg-chip:hover .dsg-chip-actions,.dsg-chip.active .dsg-chip-actions{opacity:1}
.dsg-icon{appearance:none;border:0;background:transparent;cursor:pointer;border-radius:4px;
  color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:11px;line-height:16px;padding:0 3px}
.dsg-icon:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dsg-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dsg-search{flex:1;min-width:120px;font-family:inherit;font-size:12px;padding:4px 8px;border-radius:6px;
  border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);
  color:var(--dsw-alias-label-primary)}
.dsg-list{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;overflow:hidden;
  background:var(--dsw-alias-bg-layer-1);min-height:64px}
.dsg-row{display:flex;align-items:center;gap:8px;padding:7px 10px;font-size:12.5px;line-height:20px;
  border-top:1px solid var(--dsw-alias-border-l1);cursor:grab;position:relative}
.dsg-row:first-child{border-top:0}
.dsg-row:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsg-row.dragging{opacity:.45}
.dsg-row.before{box-shadow:inset 0 2px 0 var(--dsw-alias-brand-primary)}
.dsg-row.after{box-shadow:inset 0 -2px 0 var(--dsw-alias-brand-primary)}
.dsg-grip{flex-shrink:0;color:var(--dsw-alias-label-secondary);font-size:10px;letter-spacing:-2px}
.dsg-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-primary);cursor:pointer}
.dsg-title:hover{text-decoration:underline}
.dsg-empty{padding:18px 12px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsg-note{font-size:11.5px;line-height:18px;color:var(--dsw-alias-label-secondary);margin:0}
.dsg-error{font-size:11.5px;line-height:18px;margin:0;color:var(--dsw-alias-state-error-primary,
  var(--dsw-alias-state-warn-primary))}
.dsg-pick{display:flex;align-items:center;gap:8px;width:100%;text-align:left;font-family:inherit;
  font-size:12.5px;line-height:20px;padding:7px 10px;border:0;border-top:1px solid var(--dsw-alias-border-l1);
  background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer}
.dsg-pick:first-child{border-top:0}
.dsg-pick:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsg-pick.current{font-weight:600}
.dsg-pick.locked{opacity:.55;cursor:default}
.dsg-pick.locked:hover{background:transparent}
.dsg-pick-path{flex:0 0 auto;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-size:10.5px;color:var(--dsw-alias-label-secondary);opacity:.8}
.dsg-move-section{display:flex;flex-direction:column;gap:6px;margin-bottom:2px}
.dsg-check-dot{margin-left:auto;font-size:11px;color:var(--dsw-alias-brand-primary)}
`;

    function Style() {
      return h('style', null, CSS);
    }

    function IconTrash({ size = 15, color = 'currentColor' }) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, style: { flexShrink: 0 } },
        h('path', {
          d: 'M3 4.5h10M6.5 4.5V3.2c0-.4.3-.7.7-.7h1.6c.4 0 .7.3.7.7v1.3M4.3 4.5l.6 8.1c0 .5.4.9.9.9h4.4c.5 0 .9-.4.9-.9l.6-8.1',
          stroke: color,
          strokeWidth: 1.3,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      );
    }

    /* ------------------------------------------------------- delete dialog */

    let deleteRequest = null;
    const requestListeners = new Set();

    function openDeleteDialog(sessionId, title) {
      deleteRequest = { sessionId, title: title || '' };
      for (const listener of requestListeners) listener();
    }

    function closeDeleteDialog() {
      deleteRequest = null;
      for (const listener of requestListeners) listener();
    }

    function useDeleteRequest() {
      const [request, setRequest] = React.useState(deleteRequest);
      React.useEffect(() => {
        const listener = () => setRequest(deleteRequest);
        requestListeners.add(listener);
        listener();
        return () => {
          requestListeners.delete(listener);
        };
      }, []);
      return request;
    }

    function DeleteDialog() {
      const t = useLocale();
      const request = useDeleteRequest();
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState(null);
      const [probe, setProbe] = React.useState(null);
      const cancelRef = React.useRef(null);

      const key = request ? request.sessionId : null;
      // Ask the Host whether the turn is generating before offering the action:
      // "loaded" is a warning, "running" is a refusal.
      React.useEffect(() => {
        if (!key) return undefined;
        let alive = true;
        setProbe(null);
        call('inspect', { sessionId: key })
          .then((data) => {
            if (alive) setProbe({ live: Boolean(data.live), running: Boolean(data.running) });
          })
          .catch(() => {
            if (alive) setProbe(null);
          });
        return () => {
          alive = false;
        };
      }, [key]);

      React.useEffect(() => {
        if (!key) return undefined;
        setError(null);
        setBusy(false);
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            closeDeleteDialog();
          }
        };
        document.addEventListener('keydown', onKeyDown);
        const focusTimer = setTimeout(() => {
          try {
            cancelRef.current?.focus?.();
          } catch {
            /* ignore */
          }
        }, 0);
        return () => {
          document.removeEventListener('keydown', onKeyDown);
          clearTimeout(focusTimer);
        };
      }, [key]);

      if (!request) return null;

      const title = request.title || t('unknownTitle');
      const running = Boolean(probe && probe.running);
      const loaded = Boolean(probe && probe.live && !running);
      const confirm = async () => {
        if (busy || running) return;
        setBusy(true);
        setError(null);
        try {
          await call('trash', { sessionId: request.sessionId, title: request.title });
          announceChange();
          closeDeleteDialog();
        } catch (failure) {
          setError(t('dialogError', { message: messageOf(failure) }));
          setBusy(false);
        }
      };

      return h(
        React.Fragment,
        null,
        h(Style),
        h(
          'div',
          {
            className: 'dst-backdrop',
            onMouseDown: (event) => {
              if (event.target === event.currentTarget && !busy) closeDeleteDialog();
            },
          },
          h(
            'div',
            { className: 'dst-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dst-dialog-title' },
            h('h2', { className: 'dst-dialog-title', id: 'dst-dialog-title' }, t('dialogTitle')),
            h('p', { className: 'dst-dialog-body' }, t('dialogBody', { title })),
            loaded ? h('p', { className: 'dst-warn' }, t('dialogLoaded')) : null,
            running ? h('p', { className: 'dst-error', role: 'alert' }, t('dialogRunning')) : null,
            error ? h('p', { className: 'dst-error', role: 'alert' }, error) : null,
            h(
              'div',
              { className: 'dst-dialog-actions' },
              h(
                'button',
                { type: 'button', className: 'dst-btn', ref: cancelRef, disabled: busy, onClick: closeDeleteDialog },
                t('cancel'),
              ),
              h(
                'button',
                { type: 'button', className: 'dst-btn danger', disabled: busy || running, onClick: confirm },
                busy ? t('trashBusy') : t('trashAction'),
              ),
            ),
          ),
        ),
      );
    }

    /* ---------------------------------------------------------- menu row */

    function TrashRow(props) {
      const t = useLocale();
      // The slot guarantees the MenuOpenState hook; calling it at the top level
      // keeps the hook order stable across renders.
      const [, setMenuOpen] = props.useMenuOpenState();
      const select = () => {
        try {
          setMenuOpen(false);
        } catch {
          /* the menu may already be closing */
        }
        openDeleteDialog(props.sessionId, props.displayTitle);
      };

      // `MenuItemButton` may be a plain function or a forwardRef/memo object;
      // both render, so test for presence rather than for `typeof function`.
      const MenuItemButton = primitives && primitives.MenuItemButton;
      if (MenuItemButton) {
        const TrashIcon = primitives.IconTrashOutlineRegular || primitives.IconTrashOutline;
        return h(MenuItemButton, {
          icon: TrashIcon ? h(TrashIcon, { size: 14 }) : undefined,
          onSelect: select,
          children: t('menuDelete'),
        });
      }

      return h(
        'button',
        { type: 'button', role: 'menuitem', className: 'dst-menu-item', onClick: select },
        h(IconTrash, null),
        h('span', null, t('menuDelete')),
      );
    }

    /* ------------------------------------------------------------- bin page */

    function formatBytes(bytes) {
      const value = Number(bytes) || 0;
      if (value < 1024) return `${value} B`;
      const units = ['KB', 'MB', 'GB'];
      let scaled = value / 1024;
      let index = 0;
      while (scaled >= 1024 && index < units.length - 1) {
        scaled /= 1024;
        index += 1;
      }
      return `${scaled >= 10 ? scaled.toFixed(0) : scaled.toFixed(1)} ${units[index]}`;
    }

    function formatTime(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '';
      try {
        return new Date(value).toLocaleString();
      } catch {
        return '';
      }
    }

    function BinPanel() {
      const t = useLocale();
      const [state, setState] = React.useState({ status: 'loading', entries: [], error: null });
      const [emptyConfirm, setEmptyConfirm] = React.useState(false);
      const [busyId, setBusyId] = React.useState(null);
      const [confirmId, setConfirmId] = React.useState(null);
      const [notice, setNotice] = React.useState(null);
      const alive = React.useRef(true);

      const load = React.useCallback(async () => {
        setState((current) => ({ ...current, status: 'loading', error: null }));
        try {
          const data = await call('list');
          if (!alive.current) return;
          setState({ status: 'ready', entries: Array.isArray(data.entries) ? data.entries : [], error: null });
        } catch (failure) {
          if (!alive.current) return;
          setState({ status: 'error', entries: [], error: t('loadFailed', { message: messageOf(failure) }) });
        }
      }, [t]);

      React.useEffect(() => {
        alive.current = true;
        load();
        const onChange = () => load();
        window.addEventListener(CHANGE_EVENT, onChange);
        return () => {
          alive.current = false;
          window.removeEventListener(CHANGE_EVENT, onChange);
        };
      }, [load]);

      const restore = async (entry) => {
        if (busyId) return;
        setBusyId(entry.id);
        setNotice(null);
        try {
          const data = await call('restore', { entryId: entry.id });
          const warnings = Array.isArray(data.warnings) ? data.warnings : [];
          setNotice(warnings.length > 0 ? warnings.join(' ') : t('restored'));
          announceChange();
        } catch (failure) {
          setNotice(t('restoreFailed', { message: messageOf(failure) }));
        } finally {
          setBusyId(null);
          setConfirmId(null);
        }
      };

      const purge = async (entry) => {
        if (busyId) return;
        setBusyId(entry.id);
        setNotice(null);
        try {
          await call('purge', { entryId: entry.id });
          setNotice(t('purged'));
          announceChange();
        } catch (failure) {
          setNotice(t('purgeFailed', { message: messageOf(failure) }));
        } finally {
          setBusyId(null);
          setConfirmId(null);
        }
      };

      const emptyBin = async () => {
        if (busyId) return;
        setBusyId('*');
        setNotice(null);
        try {
          await call('empty');
          setNotice(t('purged'));
          announceChange();
        } catch (failure) {
          setNotice(t('purgeFailed', { message: messageOf(failure) }));
        } finally {
          setBusyId(null);
          setEmptyConfirm(false);
        }
      };

      const rows = state.entries.map((entry) => {
        const name = entry.title || entry.sessionId || t('unknownTitle');
        const parts = [];
        parts.push(entry.workspaceTitle || entry.workspacePath || t('unknownWorkspace'));
        if (entry.trashedAt) parts.push(t('trashedAt', { time: formatTime(entry.trashedAt) }));
        parts.push(formatBytes(entry.bytes));
        if (entry.subagentCount > 0) parts.push(t('subagents', { count: entry.subagentCount }));

        const confirming = confirmId === entry.id;
        return h(
          'div',
          { className: 'dst-row', key: entry.id },
          h(
            'div',
            { className: 'dst-main' },
            h('div', { className: 'dst-name', title: name }, name),
            h('div', { className: 'dst-meta', title: parts.join(' · ') }, parts.join(' · ')),
            entry.incomplete ? h('div', { className: 'dst-meta' }, t('incomplete')) : null,
          ),
          h(
            'div',
            { className: 'dst-actions' },
            confirming
              ? [
                  h(
                    'button',
                    {
                      type: 'button',
                      key: 'yes',
                      className: 'dst-btn danger',
                      disabled: busyId !== null,
                      onClick: () => purge(entry),
                    },
                    busyId === entry.id ? t('purging') : t('confirmPurge'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      key: 'no',
                      className: 'dst-btn ghost',
                      disabled: busyId !== null,
                      onClick: () => setConfirmId(null),
                    },
                    t('cancel'),
                  ),
                ]
              : [
                  entry.incomplete
                    ? null
                    : h(
                        'button',
                        {
                          type: 'button',
                          key: 'restore',
                          className: 'dst-btn',
                          disabled: busyId !== null,
                          onClick: () => restore(entry),
                        },
                        busyId === entry.id ? t('restoring') : t('restore'),
                      ),
                  h(
                    'button',
                    {
                      type: 'button',
                      key: 'purge',
                      className: 'dst-btn danger',
                      disabled: busyId !== null,
                      onClick: () => setConfirmId(entry.id),
                    },
                    t('purge'),
                  ),
                ],
          ),
        );
      });

      return h(
        React.Fragment,
        null,
        h(
          'div',
          { className: 'dst-head' },
          h('h2', { className: 'dst-title' }, t('settingsLabel')),
          h(
            'button',
            { type: 'button', className: 'dst-btn ghost', disabled: state.status === 'loading', onClick: load },
            t('refresh'),
          ),
          state.entries.length > 0
            ? emptyConfirm
              ? [
                  h(
                    'button',
                    { type: 'button', key: 'yes', className: 'dst-btn danger', disabled: busyId !== null, onClick: emptyBin },
                    busyId === '*' ? t('purging') : t('confirmEmpty'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      key: 'no',
                      className: 'dst-btn ghost',
                      disabled: busyId !== null,
                      onClick: () => setEmptyConfirm(false),
                    },
                    t('cancel'),
                  ),
                ]
              : h(
                  'button',
                  {
                    type: 'button',
                    className: 'dst-btn danger',
                    disabled: busyId !== null,
                    onClick: () => setEmptyConfirm(true),
                  },
                  t('emptyBin'),
                )
            : null,
        ),
        h('p', { className: 'dst-note' }, t('settingsHint')),
        notice ? h('p', { className: 'dst-error', role: 'status' }, notice) : null,
        state.status === 'error'
          ? h(
              'div',
              null,
              h('p', { className: 'dst-error', role: 'alert' }, state.error),
              h('button', { type: 'button', className: 'dst-btn', onClick: load }, t('retry')),
            )
          : null,
        state.status === 'loading' && state.entries.length === 0
          ? h('div', { className: 'dst-list' }, h('div', { className: 'dst-empty' }, t('loading')))
          : state.entries.length === 0
            ? h('div', { className: 'dst-list' }, h('div', { className: 'dst-empty' }, t('empty')))
            : h('div', { className: 'dst-list', role: 'list' }, rows),
      );
    }

    /* ---------------------------------------------------------- batch page */

    // E_LIVE only reaches us from a Host half that predates the running-only
    // fence (the Host needs an app restart, the client does not), so keep its
    // own wording instead of pretending the turn is generating.
    const SKIP_KEYS = {
      E_RUNNING: 'skipRunning',
      E_LIVE: 'skipLive',
      E_NOT_FOUND: 'skipNotFound',
      E_ALREADY_TRASHED: 'skipAlready',
      E_ARCHIVE: 'skipArchive',
      E_CONFLICT: 'skipConflict',
      E_BLOCKED: 'skipBusy',
      E_BUSY: 'skipBusy',
    };

    function BatchPanel(props) {
      const t = useLocale();
      // One subscription each, like the shipped settings panels: the selector
      // returns the whole snapshot so membership and titles agree per render.
      const workspaceState = props.useWorkspaces((snapshot) => snapshot);
      const sessionState = props.useSessions((snapshot) => snapshot);
      const items = workspaceState ? workspaceState.items : undefined;
      const archivedIds = workspaceState ? workspaceState.archivedSessionIds : undefined;
      const byId = sessionState ? sessionState.byId : undefined;
      const sessionIds = sessionState ? sessionState.ids : undefined;
      const statuses = props.useSessionStatus((snapshot) => snapshot);
      const isRunning = (id) => {
        if (!statuses || typeof statuses.get !== 'function') return false;
        const status = statuses.get(id);
        return Boolean(status && status.running);
      };
      const archived = React.useMemo(() => new Set(Array.isArray(archivedIds) ? archivedIds : []), [archivedIds]);

      const groups = React.useMemo(() => {
        const rows = byId && typeof byId === 'object' ? byId : {};
        // Mirror the shipped list: a trashed Session is archived, and archived
        // rows are hidden from the default view. Keeping them here would let a
        // second pass select a Session whose log has already left its directory.
        const usable = (id) => {
          const row = rows[id];
          return Boolean(row) && row.blank !== true && row.origin !== 'subagent' && !archived.has(id);
        };
        const known = new Set();
        const result = [];
        for (const workspace of Array.isArray(items) ? items : []) {
          const members = (Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []).filter(usable);
          for (const id of members) known.add(id);
          if (members.length > 0) {
            result.push({
              key: workspace.workspaceId,
              label: workspace.title || workspace.cwd || workspace.path || t('unknownWorkspace'),
              ids: members,
            });
          }
        }
        const loose = (Array.isArray(sessionIds) ? sessionIds : []).filter((id) => !known.has(id) && usable(id));
        if (loose.length > 0) result.push({ key: '__ungrouped__', label: t('noWorkspace'), ids: loose });
        return result;
      }, [items, byId, sessionIds, archived, t]);

      const [selected, setSelected] = React.useState(() => new Set());
      const [busy, setBusy] = React.useState(false);
      const [confirming, setConfirming] = React.useState(false);
      const [notice, setNotice] = React.useState(null);
      const [outcome, setOutcome] = React.useState(null);

      // A row can leave the list (deleted elsewhere, or it started running)
      // while it is checked.
      React.useEffect(() => {
        const valid = new Set();
        for (const group of groups) {
          for (const id of group.ids) if (!isRunning(id)) valid.add(id);
        }
        setSelected((current) => {
          let changed = false;
          const next = new Set();
          for (const id of current) {
            if (valid.has(id)) next.add(id);
            else changed = true;
          }
          return changed ? next : current;
        });
      }, [groups, statuses]);

      const allIds = React.useMemo(
        () => groups.flatMap((group) => group.ids.filter((id) => !isRunning(id))),
        [groups, statuses],
      );
      const count = selected.size;

      const toggle = (id) => {
        setOutcome(null);
        setSelected((current) => {
          const next = new Set(current);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      };

      const setGroup = (ids, on) => {
        setOutcome(null);
        setSelected((current) => {
          const next = new Set(current);
          for (const id of ids) {
            if (on) next.add(id);
            else next.delete(id);
          }
          return next;
        });
      };

      const runBatch = async () => {
        if (busy || selected.size === 0) return;
        setBusy(true);
        setNotice(null);
        try {
          const data = await call('trash-many', { sessionIds: [...selected] });
          const results = Array.isArray(data.results) ? data.results : [];
          const failed = results.filter((result) => !result.ok);
          setOutcome({ trashed: Number(data.trashed) || 0, failed });
          setSelected(new Set());
          setConfirming(false);
          announceChange();
        } catch (failure) {
          setNotice(t('batchFailed', { message: messageOf(failure) }));
        } finally {
          setBusy(false);
        }
      };

      const titleOf = (id) => {
        const row = byId ? byId[id] : undefined;
        const title = row && typeof row.title === 'string' ? row.title.trim() : '';
        return title || id;
      };

      const reasonOf = (result) => {
        const key = SKIP_KEYS[result.code];
        if (key) return t(key);
        return result.message || t('skipOther');
      };

      const groupNodes = groups.map((group) => {
        const selectable = group.ids.filter((id) => !isRunning(id));
        const every = selectable.length > 0 && selectable.every((id) => selected.has(id));
        return h(
          'div',
          { className: 'dst-group', key: group.key },
          h(
            'div',
            { className: 'dst-group-head' },
            h('span', { className: 'dst-group-name', title: group.label }, group.label),
            h('span', null, String(group.ids.length)),
            h(
              'button',
              {
                type: 'button',
                className: 'dst-btn ghost',
                disabled: busy,
                onClick: () => setGroup(selectable, !every),
              },
              every ? t('deselectWorkspace') : t('selectWorkspace'),
            ),
          ),
          group.ids.map((id) => {
            const row = byId ? byId[id] : undefined;
            const name = titleOf(id);
            const when = row ? formatTime(row.createdAt) : '';
            const running = isRunning(id);
            return h(
              'label',
              { className: 'dst-batch-row', key: id },
              h('input', {
                type: 'checkbox',
                className: 'dst-check',
                checked: selected.has(id),
                disabled: busy || running,
                onChange: () => toggle(id),
              }),
              h('span', { className: 'dst-row-name', title: name }, name),
              running ? h('span', { className: 'dst-tag' }, t('runningTag')) : null,
              archived.has(id) ? h('span', { className: 'dst-tag' }, t('archivedTag')) : null,
              when ? h('span', { className: 'dst-tag' }, when) : null,
            );
          }),
        );
      });

      return h(
        React.Fragment,
        null,
        h(
          'div',
          { className: 'dst-head' },
          h('h2', { className: 'dst-title' }, t('batchTitle')),
          h('span', { className: 'dst-note' }, t('selectedCount', { count })),
          h(
            'button',
            {
              type: 'button',
              className: 'dst-btn ghost',
              disabled: busy || count === allIds.length,
              onClick: () => setGroup(allIds, true),
            },
            t('selectAll'),
          ),
          h(
            'button',
            { type: 'button', className: 'dst-btn ghost', disabled: busy || count === 0, onClick: () => setGroup(allIds, false) },
            t('clearSelection'),
          ),
        ),
        h('p', { className: 'dst-note' }, t('batchHint')),
        notice ? h('p', { className: 'dst-error', role: 'alert' }, notice) : null,
        outcome
          ? h(
              'div',
              null,
              h(
                'p',
                { className: 'dst-note', role: 'status' },
                outcome.failed.length > 0
                  ? `${t('batchDone', { count: outcome.trashed })} · ${t('batchSkipped', { count: outcome.failed.length })}`
                  : t('batchDone', { count: outcome.trashed }),
              ),
              outcome.failed.length > 0
                ? h(
                    'ul',
                    { className: 'dst-batch-skip' },
                    outcome.failed.slice(0, 8).map((result) =>
                      h('li', { key: result.sessionId }, `${titleOf(result.sessionId)}：${reasonOf(result)}`),
                    ),
                  )
                : null,
            )
          : null,
        groups.length === 0
          ? h('div', { className: 'dst-list' }, h('div', { className: 'dst-empty' }, t('batchEmpty')))
          : groupNodes,
        h(
          'div',
          { className: 'dst-batch-foot' },
          confirming
            ? [
                h(
                  'button',
                  { type: 'button', key: 'yes', className: 'dst-btn danger', disabled: busy, onClick: runBatch },
                  busy ? t('batchRunning', { count }) : t('batchConfirm', { count }),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    key: 'no',
                    className: 'dst-btn ghost',
                    disabled: busy,
                    onClick: () => setConfirming(false),
                  },
                  t('cancel'),
                ),
              ]
            : h(
                'button',
                {
                  type: 'button',
                  className: 'dst-btn danger',
                  disabled: busy || count === 0,
                  onClick: () => setConfirming(true),
                },
                t('batchTrash'),
              ),
        ),
      );
    }

    /* -------------------------------------------------------------- page tabs */

    function TrashPage(props) {
      const t = useLocale();
      const [tab, setTab] = React.useState('bin');
      const tabButton = (id, label) =>
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': tab === id,
            className: tab === id ? 'dst-tab active' : 'dst-tab',
            onClick: () => setTab(id),
          },
          label,
        );
      return h(
        'div',
        { className: 'dst-page' },
        h(Style),
        h(
          'div',
          { className: 'dst-tabs', role: 'tablist' },
          tabButton('bin', t('tabsBin')),
          tabButton('batch', t('tabsBatch')),
        ),
        tab === 'bin' ? h(BinPanel, null) : h(BatchPanel, props),
      );
    }

    /* -------------------------------------------------------------- groups */

    // The management page's panel id. The shell keys `main` by the id a
    // `sidebar.panellist` entry dispatches, so both registrations share it.
    const PANEL_ID = 'session-bin-groups';
    const ALL = '__all__';
    const UNGROUPED = '__ungrouped__';

    function groupOfState(state, sessionId) {
      if (!state || !Array.isArray(state.groups)) return undefined;
      for (const group of state.groups) {
        if (Array.isArray(group.sessionIds) && group.sessionIds.includes(sessionId)) return group;
      }
      return undefined;
    }

    function lastSegment(path) {
      if (typeof path !== 'string') return '';
      const parts = path.split('/').filter((part) => part.length > 0);
      return parts.length > 0 ? parts[parts.length - 1] : path;
    }

    function titleOfRow(row, t) {
      const title = row && typeof row.title === 'string' ? row.title.trim() : '';
      return title || (row && row.id) || t('unknownTitle');
    }

    // The hover card and the move dialog read the same tiny state; a short
    // cache keeps hovering down the list from firing one request per row.
    let groupsCache = { at: 0, state: null };
    async function fetchGroupsState() {
      if (groupsCache.state && Date.now() - groupsCache.at < 4000) return groupsCache.state;
      const res = await call('groups');
      groupsCache = { at: Date.now(), state: res.state || null };
      return groupsCache.state;
    }
    function invalidateGroups() {
      groupsCache = { at: 0, state: null };
    }

    function GroupsIcon({ size = 16 }) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('circle', { cx: 2.2, cy: 3.6, r: 0.95, fill: 'currentColor' }),
        h('circle', { cx: 2.2, cy: 8, r: 0.95, fill: 'currentColor' }),
        h('circle', { cx: 2.2, cy: 12.4, r: 0.95, fill: 'currentColor' }),
        h('path', {
          d: 'M5.1 3.6h8.4M5.1 8h8.4M5.1 12.4h5.6',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          strokeLinecap: 'round',
        }),
      );
    }

    function GroupsPage(props) {
      const t = useLocale();
      const [data, setData] = React.useState(null);
      const [error, setError] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      const [bucket, setBucket] = React.useState(ALL);
      const [query, setQuery] = React.useState('');
      const [draft, setDraft] = React.useState(null);
      const [renaming, setRenaming] = React.useState(null);
      const [confirming, setConfirming] = React.useState(null);
      const [dropGroup, setDropGroup] = React.useState(null);
      const [dropRow, setDropRow] = React.useState(null);
      const [notice, setNotice] = React.useState(null);
      const dragRef = React.useRef(null);

      const load = React.useCallback(async () => {
        try {
          const res = await call('sessions');
          setData(res);
          setError(null);
        } catch (failure) {
          setError(t('actionFailed', { message: messageOf(failure) }));
        }
      }, [t]);

      React.useEffect(() => {
        load();
      }, [load]);

      const run = async (op, payload) => {
        if (busy) return null;
        setBusy(true);
        setError(null);
        try {
          const res = await call(op, payload);
          if (res && res.state) {
            setData((current) => (current ? { ...current, state: res.state } : current));
          }
          invalidateGroups();
          announceChange();
          return res;
        } catch (failure) {
          setError(t('actionFailed', { message: messageOf(failure) }));
          return null;
        } finally {
          setBusy(false);
        }
      };

      const state = data ? data.state : null;
      const sessions = data && Array.isArray(data.sessions) ? data.sessions : [];

      const rows = React.useMemo(() => {
        // Subagent children are folded under their parent in the shipped list;
        // filing them separately would let one conversation live in two groups.
        const usable = sessions.filter((row) => row && row.id && row.origin !== 'subagent');
        const byId = new Map(usable.map((row) => [row.id, row]));
        const order = (ids) =>
          Array.isArray(ids) ? ids.filter((id) => byId.has(id)).map((id) => byId.get(id)) : [];
        const groups = state && Array.isArray(state.groups) ? state.groups : [];
        const assigned = new Set();
        for (const group of groups) {
          for (const id of Array.isArray(group.sessionIds) ? group.sessionIds : []) assigned.add(id);
        }
        const loose = order(state ? state.ungrouped : []);
        const looseIds = new Set(loose.map((row) => row.id));
        const rest = usable
          .filter((row) => !assigned.has(row.id) && !looseIds.has(row.id))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        return { usable, byId, order, groups, ungrouped: [...loose, ...rest] };
      }, [sessions, state]);

      const matches = (list) => {
        const needle = query.trim().toLowerCase();
        if (needle.length === 0) return list;
        return list.filter((row) => `${titleOfRow(row, t)} ${row.id}`.toLowerCase().includes(needle));
      };

      let visible;
      if (bucket === ALL) {
        visible = matches([...rows.usable].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
      } else if (bucket === UNGROUPED) {
        visible = matches(rows.ungrouped);
      } else {
        const group = rows.groups.find((item) => item.id === bucket);
        visible = group ? matches(rows.order(group.sessionIds)) : [];
      }

      const assign = (sessionId, target, beforeSessionId) =>
        run('assign', {
          sessionId,
          groupId: target === UNGROUPED || target === null ? null : target,
          beforeSessionId: beforeSessionId || undefined,
        });

      const nextAnchor = (list, id, half) => {
        const index = list.findIndex((row) => row.id === id);
        if (index < 0) return undefined;
        if (half === 'before') return id;
        const after = list[index + 1];
        return after ? after.id : undefined;
      };

      const onRowDragStart = (event, row) => {
        dragRef.current = { id: row.id };
        try {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', row.id);
        } catch {
          /* dataTransfer may be unavailable outside a real browser */
        }
      };

      const onRowDragEnd = () => {
        dragRef.current = null;
        setDropRow(null);
        setDropGroup(null);
      };

      const halfOf = (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        return event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      };

      const onRowDragOver = (event, row) => {
        const active = dragRef.current;
        if (!active || active.id === row.id) return;
        event.preventDefault();
        setDropRow({ id: row.id, half: halfOf(event) });
      };

      const onRowDrop = (event, row) => {
        const active = dragRef.current;
        if (!active) return;
        event.preventDefault();
        const half = halfOf(event);
        setDropRow(null);
        setDropGroup(null);
        dragRef.current = null;
        // "All Sessions" is an aggregate view, so a drop there has no stable
        // position; only a drop on a group chip (left column) files a row.
        if (bucket === ALL) return;
        assign(active.id, bucket, nextAnchor(visible, row.id, half));
      };

      const onGroupDragOver = (event, groupId) => {
        if (!dragRef.current) return;
        event.preventDefault();
        setDropGroup(groupId);
      };

      const onGroupDrop = (event, groupId) => {
        const active = dragRef.current;
        if (!active) return;
        event.preventDefault();
        setDropGroup(null);
        setDropRow(null);
        dragRef.current = null;
        assign(active.id, groupId, undefined);
      };

      const saveToWorkspace = async (row) => {
        const res = await run('workspace-attach', { sessionId: row.id });
        if (res && res.workspace) {
          const title = res.workspace.title || lastSegment(res.workspace.path || '') || res.workspace.id;
          setNotice(t(res.created ? 'workspaceCreated' : 'workspaceSaved', { title }));
          await load();
        }
      };

      const createGroupNow = async () => {
        const title = (draft || '').trim();
        if (title.length === 0) return;
        const res = await run('group-create', { title });
        if (res) {
          setDraft(null);
          const created = res.state && res.state.groups ? res.state.groups[res.state.groups.length - 1] : null;
          if (created) setBucket(created.id);
        }
      };

      const commitRename = async () => {
        if (!renaming) return;
        const title = (renaming.title || '').trim();
        if (title.length === 0) {
          setRenaming(null);
          return;
        }
        const res = await run('group-rename', { groupId: renaming.id, title });
        if (res) setRenaming(null);
      };

      const deleteGroupNow = async (groupId) => {
        const res = await run('group-delete', { groupId });
        setConfirming(null);
        if (res) setBucket((current) => (current === groupId ? UNGROUPED : current));
      };

      const openRow = (row) => {
        if (props && typeof props.openSession === 'function') {
          try {
            props.openSession(row.id);
          } catch {
            /* leave the panel open */
          }
        }
      };

      const chipClass = (id) => {
        const classes = ['dsg-chip'];
        if (bucket === id) classes.push('active');
        if (dropGroup === id) classes.push('drop');
        return classes.join(' ');
      };

      const dot = (color) =>
        h('span', {
          className: 'dsg-dot',
          style: color ? { background: color } : { border: '1px solid var(--dsw-alias-border-l1)' },
        });

      const simpleChip = (id, label, count) =>
        h(
          'div',
          {
            key: id,
            className: chipClass(id),
            role: 'button',
            onClick: () => setBucket(id),
            onDragOver: (event) => onGroupDragOver(event, id),
            onDrop: (event) => onGroupDrop(event, id),
          },
          dot(null),
          h('span', { className: 'dsg-chip-label', title: label }, label),
          h('span', { className: 'dsg-count' }, t('countTag', { count })),
        );

      const groupChip = (group) => {
        const count = Array.isArray(group.sessionIds)
          ? group.sessionIds.filter((id) => rows.byId.has(id)).length
          : 0;
        if (renaming && renaming.id === group.id) {
          return h(
            'div',
            { key: group.id, className: chipClass(group.id) },
            dot(group.color),
            h('input', {
              className: 'dsg-search',
              value: renaming.title,
              autoFocus: true,
              onChange: (event) => setRenaming({ id: group.id, title: event.target.value }),
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitRename();
                }
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setRenaming(null);
                }
              },
            }),
            h('button', { type: 'button', className: 'dsg-icon', onClick: commitRename }, t('save')),
          );
        }
        const pending = confirming === group.id;
        return h(
          'div',
          {
            key: group.id,
            className: chipClass(group.id),
            role: 'button',
            onClick: () => setBucket(group.id),
            onDragOver: (event) => onGroupDragOver(event, group.id),
            onDrop: (event) => onGroupDrop(event, group.id),
          },
          dot(group.color),
          h('span', { className: 'dsg-chip-label', title: group.title }, group.title || t('untitledGroup')),
          h('span', { className: 'dsg-count' }, t('countTag', { count })),
          pending
            ? h(
                'span',
                { className: 'dsg-chip-actions', style: { display: 'flex' } },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    onClick: (event) => {
                      event.stopPropagation();
                      deleteGroupNow(group.id);
                    },
                  },
                  t('confirmDeleteGroup'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    onClick: (event) => {
                      event.stopPropagation();
                      setConfirming(null);
                    },
                  },
                  t('cancel'),
                ),
              )
            : h(
                'span',
                { className: 'dsg-chip-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    title: t('rename'),
                    onClick: (event) => {
                      event.stopPropagation();
                      setRenaming({ id: group.id, title: group.title || '' });
                    },
                  },
                  '✎',
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    title: t('deleteGroup'),
                    onClick: (event) => {
                      event.stopPropagation();
                      setConfirming(group.id);
                    },
                  },
                  '🗑',
                ),
              ),
        );
      };

      const rowElement = (row) => {
        const half = dropRow && dropRow.id === row.id ? dropRow.half : null;
        const group = groupOfState(state, row.id);
        const classes = ['dsg-row'];
        if (dragRef.current && dragRef.current.id === row.id) classes.push('dragging');
        if (half) classes.push(half);
        const title = titleOfRow(row, t);
        return h(
          'div',
          {
            key: row.id,
            className: classes.join(' '),
            draggable: true,
            onDragStart: (event) => onRowDragStart(event, row),
            onDragEnd: onRowDragEnd,
            onDragOver: (event) => onRowDragOver(event, row),
            onDrop: (event) => onRowDrop(event, row),
          },
          h('span', { className: 'dsg-grip', 'aria-hidden': true }, '::'),
          h('span', { className: 'dsg-title', title: t('openHint'), onClick: () => openRow(row) }, title),
          row.workspace
            ? h('span', { className: 'dst-tag' }, row.workspace.title || lastSegment(row.workspace.path || ''))
            : null,
          bucket === ALL && group
            ? h(
                'span',
                { className: 'dst-tag', style: { borderLeft: `3px solid ${group.color}`, paddingLeft: '5px' } },
                group.title || t('untitledGroup'),
              )
            : null,
          row.archived ? h('span', { className: 'dst-tag' }, t('archivedTag')) : null,
          row.running ? h('span', { className: 'dst-tag' }, t('runningTag')) : null,
          !row.workspace && !row.archived
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dst-btn ghost',
                  disabled: busy,
                  title: t('workspaceSaveHint'),
                  onClick: (event) => {
                    event.stopPropagation();
                    saveToWorkspace(row);
                  },
                },
                t('workspaceSave'),
              )
            : null,
        );
      };

      return h(
        'div',
        { className: 'dst-page' },
        h(Style),
        h(
          'div',
          { className: 'dst-head' },
          h('h2', { className: 'dst-title' }, t('panelLabel')),
          h('button', { type: 'button', className: 'dst-btn ghost', disabled: busy, onClick: load }, t('refresh')),
        ),
        h('p', { className: 'dsg-note' }, t('groupsHint')),
        error ? h('p', { className: 'dsg-error', role: 'alert' }, error) : null,
        notice ? h('p', { className: 'dsg-note', role: 'status' }, notice) : null,
        data === null && error === null ? h('div', { className: 'dsg-empty' }, t('loading')) : null,
        data
          ? h(
              'div',
              { className: 'dsg-layout' },
              h(
                'div',
                { className: 'dsg-side' },
                h('div', { className: 'dsg-side-head' }, t('panelLabel')),
                simpleChip(ALL, t('allSessions'), rows.usable.length),
                rows.groups.map(groupChip),
                simpleChip(UNGROUPED, t('ungroupedLabel'), rows.ungrouped.length),
                draft === null
                  ? h(
                      'button',
                      { type: 'button', className: 'dst-btn ghost', onClick: () => setDraft('') },
                      `+ ${t('newGroup')}`,
                    )
                  : h(
                      'div',
                      { className: 'dsg-toolbar' },
                      h('input', {
                        className: 'dsg-search',
                        value: draft,
                        autoFocus: true,
                        placeholder: t('groupNamePlaceholder'),
                        onChange: (event) => setDraft(event.target.value),
                        onKeyDown: (event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            createGroupNow();
                          }
                          if (event.key === 'Escape') {
                            event.preventDefault();
                            setDraft(null);
                          }
                        },
                      }),
                      h(
                        'button',
                        { type: 'button', className: 'dst-btn', disabled: busy, onClick: createGroupNow },
                        t('create'),
                      ),
                      h('button', { type: 'button', className: 'dst-btn ghost', onClick: () => setDraft(null) }, t('cancel')),
                    ),
              ),
              h(
                'div',
                { className: 'dsg-main' },
                h(
                  'div',
                  { className: 'dsg-toolbar' },
                  h('input', {
                    className: 'dsg-search',
                    value: query,
                    placeholder: t('searchPlaceholder'),
                    onChange: (event) => setQuery(event.target.value),
                  }),
                  busy ? h('span', { className: 'dsg-note' }, t('busyNote')) : null,
                ),
                h(
                  'div',
                  { className: 'dsg-list' },
                  visible.length === 0
                    ? h('div', { className: 'dsg-empty' }, bucket === ALL ? t('emptyAll') : t('emptyGroup'))
                    : visible.map(rowElement),
                ),
              ),
            )
          : null,
      );
    }

    /* ------------------------------------------- sidebar: move menu + hover */

    let moveRequest = null;
    const moveListeners = new Set();

    function openMoveDialog(sessionId, title) {
      moveRequest = { sessionId, title: title || '' };
      for (const listener of moveListeners) listener();
    }

    function closeMoveDialog() {
      moveRequest = null;
      for (const listener of moveListeners) listener();
    }

    function useMoveRequest() {
      const [request, setRequest] = React.useState(moveRequest);
      React.useEffect(() => {
        const listener = () => setRequest(moveRequest);
        moveListeners.add(listener);
        listener();
        return () => {
          moveListeners.delete(listener);
        };
      }, []);
      return request;
    }

    function MoveToGroupRow(props) {
      const t = useLocale();
      const [, setMenuOpen] = props.useMenuOpenState();
      const select = () => {
        try {
          setMenuOpen(false);
        } catch {
          /* the menu may already be closing */
        }
        openMoveDialog(props.sessionId, props.displayTitle);
      };
      const MenuItemButton = primitives && primitives.MenuItemButton;
      if (MenuItemButton) {
        const FolderIcon = primitives.IconFolderOpenRegular || primitives.IconFolderOpen;
        return h(MenuItemButton, {
          icon: FolderIcon ? h(FolderIcon, { size: 14 }) : undefined,
          onSelect: select,
          children: t('moveMenu'),
        });
      }
      return h(
        'button',
        { type: 'button', role: 'menuitem', onClick: select, style: { display: 'block', width: '100%', textAlign: 'left' } },
        t('moveMenu'),
      );
    }

    function GroupHoverNote(props) {
      const t = useLocale();
      const sessionId = props && (props.sessionId || props.id);
      const [group, setGroup] = React.useState(null);
      React.useEffect(() => {
        if (!sessionId) return undefined;
        let alive = true;
        fetchGroupsState()
          .then((state) => {
            if (alive) setGroup(groupOfState(state, sessionId) || null);
          })
          .catch(() => {
            if (alive) setGroup(null);
          });
        return () => {
          alive = false;
        };
      }, [sessionId]);
      if (!sessionId || !group) return null;
      return h('div', { className: 'dsg-note' }, t('hoverGroup', { name: group.title || t('untitledGroup') }));
    }

    /** Trailing-slash-insensitive path compare; the Host compares realpaths. */
    function samePath(left, right) {
      const norm = (value) => (typeof value === 'string' ? value.replace(/\/+$/, '') : '');
      const a = norm(left);
      return a.length > 0 && a === norm(right);
    }

    function MoveGroupDialog() {
      const t = useLocale();
      const request = useMoveRequest();
      const [data, setData] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState(null);
      const [draft, setDraft] = React.useState(null);
      const [renaming, setRenaming] = React.useState(null);
      const [confirming, setConfirming] = React.useState(null);
      const key = request ? request.sessionId : null;

      React.useEffect(() => {
        if (!key) return undefined;
        let alive = true;
        setData(null);
        setError(null);
        setBusy(false);
        setDraft(null);
        setRenaming(null);
        setConfirming(null);
        // One read carries both axes: the group state and every workspace, so
        // the dialog can explain a refused workspace move without a second trip.
        call('sessions')
          .then((res) => {
            if (alive) setData(res);
          })
          .catch((failure) => {
            if (alive) setError(messageOf(failure));
          });
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          closeMoveDialog();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
          alive = false;
          document.removeEventListener('keydown', onKeyDown);
        };
      }, [key]);

      if (!request) return null;

      const state = data && data.state ? data.state : null;
      const groups = state && Array.isArray(state.groups) ? state.groups : [];
      const workspaces = data && Array.isArray(data.workspaces) ? data.workspaces : [];
      const row =
        data && Array.isArray(data.sessions)
          ? data.sessions.find((item) => item && item.id === request.sessionId)
          : undefined;
      const current = groupOfState(state, request.sessionId);
      const currentId = current ? current.id : UNGROUPED;
      const cwd = row && typeof row.cwd === 'string' ? row.cwd : '';
      const cwdName = lastSegment(cwd) || cwd;
      const home = workspaces.find((workspace) => samePath(workspace.path, cwd));
      const owned = row && row.workspace ? row.workspace : null;

      const takeState = (next) => {
        if (!next) return;
        setData((currentData) => (currentData ? { ...currentData, state: next } : currentData));
      };

      const run = async (work) => {
        if (busy) return null;
        setBusy(true);
        setError(null);
        try {
          const res = await work();
          invalidateGroups();
          announceChange();
          return res;
        } catch (failure) {
          setError(t('actionFailed', { message: messageOf(failure) }));
          return null;
        } finally {
          setBusy(false);
        }
      };

      const choose = async (groupId) => {
        const res = await run(() =>
          call('assign', { sessionId: request.sessionId, groupId: groupId === UNGROUPED ? null : groupId }),
        );
        if (res) closeMoveDialog();
      };

      const attachWorkspace = async () => {
        const res = await run(() => call('workspace-attach', { sessionId: request.sessionId }));
        if (res) closeMoveDialog();
      };

      const createGroupNow = async () => {
        const title = (draft || '').trim();
        if (title.length === 0) return;
        const res = await run(() => call('group-create', { title }));
        if (!res) return;
        takeState(res.state);
        setDraft(null);
        const created =
          res.state && Array.isArray(res.state.groups) ? res.state.groups[res.state.groups.length - 1] : null;
        // Creating a group here means you meant to file the Session into it.
        if (created) await choose(created.id);
      };

      const commitRename = async () => {
        if (!renaming) return;
        const title = (renaming.title || '').trim();
        if (title.length === 0) {
          setRenaming(null);
          return;
        }
        const res = await run(() => call('group-rename', { groupId: renaming.id, title }));
        if (!res) return;
        takeState(res.state);
        setRenaming(null);
      };

      const deleteGroupNow = async (groupId) => {
        const res = await run(() => call('group-delete', { groupId }));
        setConfirming(null);
        if (res) takeState(res.state);
      };

      const dot = (color) =>
        h('span', {
          className: 'dsg-dot',
          style: color ? { background: color } : { border: '1px solid var(--dsw-alias-border-l1)' },
        });

      const pick = (id, label, color) =>
        h(
          'div',
          {
            key: id,
            className: id === currentId ? 'dsg-pick current' : 'dsg-pick',
            role: 'button',
            onClick: () => {
              if (!busy) choose(id);
            },
          },
          dot(color),
          h('span', { className: 'dsg-chip-label' }, label),
          id === currentId ? h('span', { className: 'dsg-check-dot' }, '✓') : null,
        );

      const groupRow = (group) => {
        if (renaming && renaming.id === group.id) {
          return h(
            'div',
            { key: group.id, className: 'dsg-toolbar', style: { padding: '5px 8px' } },
            h('input', {
              className: 'dsg-search',
              value: renaming.title,
              autoFocus: true,
              onChange: (event) => setRenaming({ id: group.id, title: event.target.value }),
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitRename();
                }
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setRenaming(null);
                }
              },
            }),
            h('button', { type: 'button', className: 'dst-btn', disabled: busy, onClick: commitRename }, t('save')),
            h(
              'button',
              { type: 'button', className: 'dst-btn ghost', onClick: () => setRenaming(null) },
              t('cancel'),
            ),
          );
        }
        const active = group.id === currentId;
        const pending = confirming === group.id;
        return h(
          'div',
          {
            key: group.id,
            className: active ? 'dsg-pick current' : 'dsg-pick',
            role: 'button',
            onClick: () => {
              if (!pending && !busy) choose(group.id);
            },
          },
          dot(group.color),
          h('span', { className: 'dsg-chip-label' }, group.title || t('untitledGroup')),
          pending
            ? h(
                'span',
                { className: 'dsg-chip-actions', style: { opacity: 1 } },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    disabled: busy,
                    onClick: (event) => {
                      event.stopPropagation();
                      deleteGroupNow(group.id);
                    },
                  },
                  t('confirmDeleteGroup'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    onClick: (event) => {
                      event.stopPropagation();
                      setConfirming(null);
                    },
                  },
                  t('cancel'),
                ),
              )
            : h(
                'span',
                { className: 'dsg-chip-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    title: t('rename'),
                    onClick: (event) => {
                      event.stopPropagation();
                      setRenaming({ id: group.id, title: group.title || '' });
                    },
                  },
                  '✎',
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsg-icon',
                    title: t('deleteGroup'),
                    onClick: (event) => {
                      event.stopPropagation();
                      setConfirming(group.id);
                    },
                  },
                  '🗑',
                ),
              ),
          active ? h('span', { className: 'dsg-check-dot' }, '✓') : null,
        );
      };

      const workspaceRow = (workspace) => {
        const isCurrent = Boolean(owned && owned.id === workspace.id);
        const attachable = !owned && Boolean(home) && home.id === workspace.id;
        const locked = !isCurrent && !attachable;
        return h(
          'div',
          {
            key: workspace.id,
            className: `dsg-pick${isCurrent ? ' current' : ''}${locked ? ' locked' : ''}`,
            role: attachable ? 'button' : undefined,
            title: locked ? t('workspaceLocked') : workspace.path,
            onClick: attachable && !busy ? attachWorkspace : undefined,
          },
          dot(null),
          h('span', { className: 'dsg-chip-label' }, workspace.title || lastSegment(workspace.path) || workspace.id),
          h('span', { className: 'dsg-pick-path' }, lastSegment(workspace.path)),
          isCurrent
            ? h('span', { className: 'dsg-check-dot' }, '✓')
            : attachable
              ? h('span', { className: 'dsg-check-dot' }, '＋')
              : h('span', { className: 'dsg-check-dot', style: { opacity: 0.45 } }, '🔒'),
        );
      };

      const groupSection = h(
        'div',
        { className: 'dsg-move-section' },
        h('div', { className: 'dsg-side-head' }, t('moveGroupSection')),
        h('p', { className: 'dsg-note' }, t('moveGroupHint')),
        !state
          ? h('p', { className: 'dsg-note' }, t('loading'))
          : h('div', { className: 'dsg-list' }, pick(UNGROUPED, t('ungroupedLabel'), null), groups.map(groupRow)),
        draft === null
          ? h(
              'button',
              { type: 'button', className: 'dst-btn ghost', onClick: () => setDraft('') },
              `+ ${t('newGroup')}`,
            )
          : h(
              'div',
              { className: 'dsg-toolbar' },
              h('input', {
                className: 'dsg-search',
                value: draft,
                autoFocus: true,
                placeholder: t('groupNamePlaceholder'),
                onChange: (event) => setDraft(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    createGroupNow();
                  }
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setDraft(null);
                  }
                },
              }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dst-btn',
                  disabled: busy || (draft || '').trim().length === 0,
                  onClick: createGroupNow,
                },
                t('create'),
              ),
              h('button', { type: 'button', className: 'dst-btn ghost', onClick: () => setDraft(null) }, t('cancel')),
            ),
      );

      const workspaceSection = h(
        'div',
        { className: 'dsg-move-section' },
        h('div', { className: 'dsg-side-head' }, t('moveWorkspaceSection')),
        owned
          ? h(
              'p',
              { className: 'dsg-note' },
              t('workspaceCurrent', { title: owned.title || lastSegment(owned.path || '') || owned.id }),
            )
          : cwd.length === 0
            ? h('p', { className: 'dsg-note' }, t('workspaceNoCwd'))
            : h(
                'button',
                { type: 'button', className: 'dst-btn', disabled: busy, onClick: attachWorkspace },
                home
                  ? t('workspaceAttach', { title: home.title || cwdName })
                  : t('workspaceAttachCreate', { title: cwdName }),
              ),
        workspaces.length === 0 ? null : h('div', { className: 'dsg-list' }, workspaces.map(workspaceRow)),
        h('p', { className: 'dsg-note' }, t('moveWorkspaceNote')),
      );

      return h(
        React.Fragment,
        null,
        h(Style),
        h(
          'div',
          {
            className: 'dst-backdrop',
            onMouseDown: (event) => {
              if (event.target === event.currentTarget && !busy) closeMoveDialog();
            },
          },
          h(
            'div',
            { className: 'dst-dialog', role: 'dialog', 'aria-modal': 'true', style: { width: 'min(460px,100%)' } },
            h('h2', { className: 'dst-dialog-title' }, t('moveTitle')),
            h('p', { className: 'dst-dialog-body' }, t('moveHint', { title: request.title || t('unknownTitle') })),
            error ? h('p', { className: 'dsg-error', role: 'alert' }, error) : null,
            !data && !error ? h('p', { className: 'dsg-note' }, t('loading')) : null,
            data ? groupSection : null,
            data ? workspaceSection : null,
            h(
              'div',
              { className: 'dst-dialog-actions' },
              h('button', { type: 'button', className: 'dst-btn', disabled: busy, onClick: closeMoveDialog }, t('cancel')),
            ),
          ),
        ),
      );
    }

    /* ---------------------------------------------------------------- apply */

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        localeCtx = ctx;
        lang = pickLang(ctx);
        try {
          ctx.effect(() => ctx.locale.subscribe(() => {
            lang = pickLang(ctx);
          }), 'session-trash: locale');
        } catch {
          /* locale is optional for this half */
        }

        // Read a client service without making the whole half depend on it: a
        // composition without the layout service still gets the panel, only the
        // "open this Session" jump degrades.
        const service = (name) => {
          try {
            return ctx.get(name);
          } catch {
            return undefined;
          }
        };

        const openSession = (sessionId) => {
          const layout = service('layout');
          try {
            layout?.selectPanel?.(null);
          } catch {
            /* a composition without the layout service keeps the panel open */
          }
          const workspace = service('uiWorkspace');
          try {
            workspace?.openSession?.(sessionId);
          } catch {
            /* no workspace browser: the row simply does not navigate */
          }
        };

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          inject: () => ({ openSession }),
        }, GroupsPage));

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 60,
          label: () => tt('panelLabel'),
        }, GroupsIcon));

        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item',
          id: 'session-trash-move',
          order: 490,
        }, MoveToGroupRow));

        ctx.slots.inject('sidebar.session.row.hover', () => ctx.slots.register({
          name: 'sidebar.session.row.hover',
          id: 'session-trash-group',
          order: 40,
        }, GroupHoverNote));

        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item',
          id: 'session-trash-delete',
          order: 500,
        }, TrashRow));

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'session-trash',
          order: 45,
          label: () => tt('settingsLabel'),
        }, TrashPage));

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-trash-dialog',
          order: 60,
        }, DeleteDialog));

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-trash-move-dialog',
          order: 61,
        }, MoveGroupDialog));
      },
    };
  },
});
