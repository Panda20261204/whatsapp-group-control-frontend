<template>
  <div class="device-nurture">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>养号任务-真机</h3>
          <p>养号容器与新号容器分离；每个新号匹配 n 个养号账号，周期 m 天。创建时自动收集所选容器内所有 WS 状态正常账号并固定，新号每日会话数按周期逐日配置；配对完美或成功后不再执行，第一轮失败的会话排到队尾，最多重试 1 次（含第一轮养号发送失败）。会话失败后养号进入间隔；新号还有待执行配对时不进入并清除冷却，已无其他匹配时也进入间隔。</p>
        </div>
        <div class="toolbar-actions">
          <el-button :icon="Refresh" @click="fetchTasks">刷新</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">创建任务</el-button>
        </div>
      </div>
    </el-card>

    <el-card class="filter-card" shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部状态" style="width: 150px">
            <el-option v-for="(item, key) in taskStatusMap" :key="key" :label="item.text" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="filters.keyword" clearable placeholder="任务名称 / 容器 / 账号" style="width: 240px" @keyup.enter="search" />
        </el-form-item>
        <el-button type="primary" :icon="Search" @click="search">查询</el-button>
        <el-button :icon="RefreshRight" @click="resetFilters">重置</el-button>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <div class="table-title">
          <span>任务列表</span>
          <span>共 {{ total }} 个任务</span>
        </div>
      </template>
      <el-table :data="tasks" border stripe v-loading="loading" empty-text="暂无真机养号任务">
        <el-table-column label="任务名称" min-width="170" fixed="left">
          <template #default="{ row }">
            <div class="task-name">{{ row.name }}</div>
            <el-tag size="small" :type="statusTag(row.status)">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="养号容器 / 新号容器" min-width="220">
          <template #default="{ row }">
            <div class="role-line">
              <span class="role-badge nurture">养号</span>
              <span class="role-text">{{ (row.nurtureContainers || []).join('、') || '-' }}</span>
            </div>
            <div class="role-line">
              <span class="role-badge new">新号</span>
              <span class="role-text">{{ (row.newContainers || []).join('、') || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="账号与匹配" min-width="170">
          <template #default="{ row }">
            <div>养号 {{ (row.nurtureAccounts || []).length }} 个 / 新号 {{ (row.newAccounts || []).length }} 个</div>
            <div class="muted">每新号匹配 {{ row.matchesPerNew }} 个养号</div>
          </template>
        </el-table-column>
        <el-table-column label="养号周期" min-width="150">
          <template #default="{ row }">
            <div>{{ row.nurtureCycleDays }} 天</div>
            <div class="muted">截止 {{ formatDate(row.cycleEndsAt) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="每日会话 / 间隔" min-width="175">
          <template #default="{ row }">
            <div :title="dailySessionsPlan(row)">{{ dailySessionsSummary(row) }}</div>
            <div class="muted">养号间隔 {{ row.nurtureCooldownMin }}-{{ row.nurtureCooldownMax }} 分</div>
            <div class="muted">新号间隔 {{ row.newCooldownMin }}-{{ row.newCooldownMax }} 分</div>
          </template>
        </el-table-column>
        <el-table-column label="对话参数" min-width="195">
          <template #default="{ row }">
            <div>{{ row.minDelay }}-{{ row.maxDelay }} 秒 · {{ row.minRounds }}-{{ row.maxRounds }} 轮</div>
            <div class="muted">首条确认 {{ row.firstReceiptMinutes }} 分 · 总期限 {{ row.matchTimeoutMinutes }} 分</div>
            <div class="muted">最大并发 {{ row.maxConcurrent }} · {{ languageLabel(row.language) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="配对与会话" min-width="245">
          <template #default="{ row }">
            <div>{{ pairingSummary(row) }}</div>
            <div class="muted">{{ sessionSummary(row) }}</div>
            <div class="muted">{{ messageSummary(row) }}</div>
            <el-progress :percentage="taskProgress(row)" :stroke-width="6" :show-text="true" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            <el-button v-if="row.status === 'pending'" link type="success" size="small" @click="runAction(row, 'start')">启动</el-button>
            <el-button v-if="row.status === 'running'" link type="warning" size="small" @click="runAction(row, 'pause')">暂停</el-button>
            <el-button v-if="row.status === 'paused'" link type="success" size="small" @click="runAction(row, 'resume')">恢复</el-button>
            <el-button v-if="row.status === 'running' || row.status === 'paused'" link type="danger" size="small" @click="runAction(row, 'stop')">停止</el-button>
            <el-button v-if="['pending', 'stopped', 'completed'].includes(row.status)" link type="danger" size="small" @click="removeTask(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :page-sizes="[20, 50, 100]"
          :total="total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleTaskSizeChange"
          @current-change="fetchTasks"
        />
      </div>
    </el-card>

    <!-- 创建任务 -->
    <el-dialog v-model="createVisible" title="创建真机养号任务" width="min(1120px, 94vw)" :close-on-click-modal="false" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="136px" class="create-form">
        <div class="form-section-title"><span class="section-title-text">基础配置</span></div>
        <el-row :gutter="16">
          <el-col :span="14" :xs="24" :sm="14">
            <el-form-item label="任务名称" prop="name">
              <el-input v-model="form.name" maxlength="80" show-word-limit placeholder="例如：巴西新号养号-第1批" />
            </el-form-item>
          </el-col>
          <el-col :span="10" :xs="24" :sm="10">
            <el-form-item label="消息语言" prop="language">
              <el-select v-model="form.language" style="width: 100%">
                <el-option label="Português (pt)" value="pt" />
                <el-option label="English (en)" value="en" />
                <el-option label="中文 (zh)" value="zh" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <div class="form-section-title">
          <span class="section-title-text">容器与账号</span>
          <span class="section-hint">养号容器与新号容器请分开选择；账号由系统按容器自动收集</span>
        </div>
        <el-row :gutter="16">
          <el-col :span="12" :xs="24" :sm="12">
            <el-form-item label="养号容器" prop="nurtureContainers">
              <el-select v-model="form.nurtureContainers" multiple filterable :loading="containersLoading" placeholder="选择养号容器" style="width: 100%">
                <el-option v-for="c in containers" :key="'nurture-' + c.containerNumber" :label="containerLabel(c)" :value="c.containerNumber" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12" :xs="24" :sm="12">
            <el-form-item label="新号容器" prop="newContainers">
              <el-select v-model="form.newContainers" multiple filterable :loading="containersLoading" placeholder="选择新号容器" style="width: 100%">
                <el-option v-for="c in containers" :key="'new-' + c.containerNumber" :label="containerLabel(c)" :value="c.containerNumber" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <div class="field-tip">容器在线数量有上限：调度会优先允许可开机的会话，在线已满时等待，不会超开。账号无需选择，创建时自动收集所选容器内所有 WS 状态正常账号并固定；后续容器设备变化不影响已创建任务。</div>
        <el-row :gutter="16" style="margin-top: 12px">
          <el-col :span="12" :xs="24" :sm="12">
            <el-form-item label="养号账号">
              <div class="account-preview" v-loading="accountPreviewLoading">
                <span class="account-count">自动收集 {{ accountPreview.nurture.length }} 个 WS 状态正常账号</span>
                <span class="muted">从所选养号容器读取，创建时固定</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="12" :xs="24" :sm="12">
            <el-form-item label="新号账号">
              <div class="account-preview" v-loading="accountPreviewLoading">
                <span class="account-count">自动收集 {{ accountPreview.new.length }} 个 WS 状态正常账号</span>
                <span class="muted">从所选新号容器读取，创建时固定</span>
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <div class="form-section-title">
          <span class="section-title-text">配对与周期</span>
          <span class="section-hint">会话结束后计算间隔；会话失败时养号进入间隔，新号还有待执行配对则不进入并清除冷却、无其他匹配时进入间隔；间隔结束且账号所在容器可用时才允许会话</span>
        </div>
        <el-row :gutter="16">
          <el-col :span="8" :xs="24" :sm="12" :lg="8">
            <el-form-item label="每新号匹配数 n" prop="matchesPerNew">
              <div class="unit-field">
                <el-input-number v-model="form.matchesPerNew" :min="1" :max="maxMatchesPerNew" :step="10" :precision="0" controls-position="right" />
                <span class="unit-label">个</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="8" :xs="24" :sm="12" :lg="8">
            <el-form-item label="养号周期 m" prop="nurtureCycleDays">
              <div class="unit-field">
                <el-input-number v-model="form.nurtureCycleDays" :min="1" :max="maxCycleDays" :precision="0" controls-position="right" />
                <span class="unit-label">天</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="8" :xs="24" :sm="24" :lg="8">
            <div class="pairing-note">
              <span class="pairing-note-title">配对说明</span>
              <span>完美 / 成功仅执行一次；第一轮未完成的失败会话排到队尾，最多重试 1 次</span>
            </div>
          </el-col>
        </el-row>
        <el-form-item label="新号每日会话数" prop="newDailySessions" class="daily-schedule-item">
          <div class="schedule-tip">
            按养号周期第 1~{{ form.nurtureCycleDays }} 天逐日配置每个新号当天的会话数上限；新增天数自动沿用最后一天配置，可逐天修改。
            <span class="schedule-total" :class="{ 'is-invalid': !positiveIntegerInRange(form.matchesPerNew, 1, maxMatchesPerNew) || dailySessionsTotal < Number(form.matchesPerNew) }">周期内合计 {{ dailySessionsTotal }} 次，需不少于每新号匹配数 n（{{ form.matchesPerNew }}）</span>
          </div>
          <div class="daily-grid">
            <div v-for="(_, index) in form.newDailySessions" :key="index" class="daily-item">
              <span class="daily-label">第 {{ index + 1 }} 天</span>
              <el-input-number v-model="form.newDailySessions[index]" :min="1" :max="dailySessionMax" :precision="0" :controls="false" />
            </div>
          </div>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="养号间隔最小" prop="nurtureCooldownMin">
              <div class="unit-field">
                <el-input-number v-model="form.nurtureCooldownMin" :min="1" :max="1440" controls-position="right" />
                <span class="unit-label">分</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="养号间隔最大" prop="nurtureCooldownMax">
              <div class="unit-field">
                <el-input-number v-model="form.nurtureCooldownMax" :min="1" :max="10080" controls-position="right" />
                <span class="unit-label">分</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="新号间隔最小" prop="newCooldownMin">
              <div class="unit-field">
                <el-input-number v-model="form.newCooldownMin" :min="1" :max="1440" controls-position="right" />
                <span class="unit-label">分</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="新号间隔最大" prop="newCooldownMax">
              <div class="unit-field">
                <el-input-number v-model="form.newCooldownMax" :min="1" :max="10080" controls-position="right" />
                <span class="unit-label">分</span>
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <div class="form-section-title">
          <span class="section-title-text">对话参数</span>
          <span class="section-hint">参考真机互聊任务</span>
        </div>
        <el-row :gutter="16">
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="消息间隔最小" prop="minDelay">
              <div class="unit-field">
                <el-input-number v-model="form.minDelay" :min="1" :max="3600" controls-position="right" />
                <span class="unit-label">秒</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="消息间隔最大" prop="maxDelay">
              <div class="unit-field">
                <el-input-number v-model="form.maxDelay" :min="1" :max="3600" controls-position="right" />
                <span class="unit-label">秒</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="对话轮数最小" prop="minRounds">
              <div class="unit-field">
                <el-input-number v-model="form.minRounds" :min="1" :max="50" controls-position="right" />
                <span class="unit-label">轮</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="对话轮数最大" prop="maxRounds">
              <div class="unit-field">
                <el-input-number v-model="form.maxRounds" :min="1" :max="100" controls-position="right" />
                <span class="unit-label">轮</span>
              </div>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="最大并发" prop="maxConcurrent">
              <div class="unit-field">
                <el-input-number v-model="form.maxConcurrent" :min="1" :max="1000" controls-position="right" />
                <span class="unit-label">个</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="首条消息确认期限" prop="firstReceiptMinutes">
              <div class="unit-field">
                <el-input-number v-model="form.firstReceiptMinutes" :min="1" :max="1440" controls-position="right" />
                <span class="unit-label">分</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <el-form-item label="单个匹配总期限" prop="matchTimeoutMinutes">
              <div class="unit-field">
                <el-input-number v-model="form.matchTimeoutMinutes" :min="1" :max="1440" controls-position="right" />
                <span class="unit-label">分</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6" :xs="24" :sm="12" :lg="6">
            <div class="param-note">首条消息确认期限不能大于单个匹配总期限；超时按失败处理。</div>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="submitCreate">创建任务</el-button>
      </template>
    </el-dialog>

    <!-- 任务详情 -->
    <el-drawer v-model="detailVisible" :title="detailTask ? `任务详情 - ${detailTask.name}` : '任务详情'" size="76%" destroy-on-close>
      <div v-if="detailTask" v-loading="detailLoading" class="detail-body">
        <div class="detail-actions">
          <el-tag :type="statusTag(detailTask.status)">{{ statusText(detailTask.status) }}</el-tag>
          <span class="muted">任务 ID：{{ detailTask.id }}</span>
          <el-button size="small" :icon="RefreshRight" @click="refreshDetail">刷新详情</el-button>
        </div>
        <el-alert v-if="detailTask.completionReason" :title="`完成说明：${detailTask.completionReason}`" type="info" :closable="false" show-icon style="margin-bottom: 12px" />

        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="消息语言">{{ languageLabel(detailTask.language) }}</el-descriptions-item>
          <el-descriptions-item label="养号周期">{{ detailTask.nurtureCycleDays }} 天</el-descriptions-item>
          <el-descriptions-item label="周期截止">{{ formatDate(detailTask.cycleEndsAt) }}</el-descriptions-item>
          <el-descriptions-item label="养号容器">{{ (detailTask.nurtureContainers || []).join('、') || '-' }}</el-descriptions-item>
          <el-descriptions-item label="新号容器">{{ (detailTask.newContainers || []).join('、') || '-' }}</el-descriptions-item>
          <el-descriptions-item label="每新号匹配">{{ detailTask.matchesPerNew }} 个养号账号</el-descriptions-item>
          <el-descriptions-item label="新号每日会话数（按周期逐日）" :span="3">
            <span class="schedule-text">{{ dailySessionsPlan(detailTask) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="养号账号（自动收集）" :span="3">{{ (detailTask.nurtureAccounts || []).join('、') || '-' }}</el-descriptions-item>
          <el-descriptions-item label="新号账号（自动收集）" :span="3">{{ (detailTask.newAccounts || []).join('、') || '-' }}</el-descriptions-item>
          <el-descriptions-item label="间隔时间">养号 {{ detailTask.nurtureCooldownMin }}-{{ detailTask.nurtureCooldownMax }} 分；新号 {{ detailTask.newCooldownMin }}-{{ detailTask.newCooldownMax }} 分（失败时养号进入间隔，新号还有待执行配对不进入、无其他匹配则进入）</el-descriptions-item>
          <el-descriptions-item label="消息间隔 / 轮数">{{ detailTask.minDelay }}-{{ detailTask.maxDelay }} 秒 / {{ detailTask.minRounds }}-{{ detailTask.maxRounds }} 轮</el-descriptions-item>
          <el-descriptions-item label="期限 / 并发">首条 {{ detailTask.firstReceiptMinutes }} 分；总期限 {{ detailTask.matchTimeoutMinutes }} 分；并发 {{ detailTask.maxConcurrent }}</el-descriptions-item>
          <el-descriptions-item label="配对统计" :span="3">{{ pairingSummary(detailTask) }}</el-descriptions-item>
          <el-descriptions-item label="会话统计" :span="3">{{ sessionSummary(detailTask) }}；{{ messageSummary(detailTask) }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ formatDate(detailTask.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="启动时间">{{ formatDate(detailTask.startedAt) }}</el-descriptions-item>
          <el-descriptions-item label="完成时间">{{ formatDate(detailTask.completedAt) }}</el-descriptions-item>
        </el-descriptions>

        <el-tabs v-model="detailTab" class="detail-tabs" @tab-change="fetchDetailTab">
          <el-tab-pane label="配对列表" name="pairings">
            <div class="tab-toolbar">
              <el-select v-model="pairingStatus" clearable placeholder="全部配对状态" style="width: 160px" @change="handlePairingFilterChange">
                <el-option v-for="(item, key) in pairingStatusMap" :key="key" :label="item.text" :value="key" />
              </el-select>
              <span class="muted">共 {{ pairingTotal }} 条配对</span>
            </div>
            <el-table :data="pairings" border stripe v-loading="pairingLoading" empty-text="暂无配对">
              <el-table-column prop="nurtureAccount" label="养号账号（先发）" min-width="150" />
              <el-table-column prop="newAccount" label="新号账号（后发）" min-width="150" />
              <el-table-column label="状态" width="100" align="center">
                <template #default="{ row }"><el-tag size="small" :type="statusTagOf(pairingStatusMap, row.status)">{{ pairingStatusText(row) }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="totalMessages" label="消息数" width="80" align="center" />
              <el-table-column label="已重试" width="80" align="center"><template #default="{ row }">{{ row.retryCount || 0 }}</template></el-table-column>
              <el-table-column prop="failureReason" label="结果说明" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ row.failureReason || '-' }}</template></el-table-column>
              <el-table-column label="开始时间" min-width="160"><template #default="{ row }">{{ formatDate(row.startedAt) }}</template></el-table-column>
              <el-table-column label="结束时间" min-width="160"><template #default="{ row }">{{ formatDate(row.endedAt) }}</template></el-table-column>
            </el-table>
            <div class="pager">
              <el-pagination v-model:current-page="pairingPage" v-model:page-size="pairingPageSize" :page-sizes="[20, 50, 100]" :total="pairingTotal" layout="total, sizes, prev, pager, next" @size-change="handlePairingSizeChange" @current-change="fetchPairings" />
            </div>
          </el-tab-pane>

          <el-tab-pane label="会话列表" name="sessions">
            <div class="tab-toolbar">
              <el-select v-model="sessionStatus" clearable placeholder="全部会话状态" style="width: 160px" @change="handleSessionFilterChange">
                <el-option v-for="(item, key) in sessionStatusMap" :key="key" :label="item.text" :value="key" />
              </el-select>
              <span class="muted">共 {{ sessionTotal }} 条会话</span>
            </div>
            <el-table :data="sessions" border stripe v-loading="sessionLoading" empty-text="暂无会话">
              <el-table-column label="会话双方" min-width="220">
                <template #default="{ row }">
                  <div><span class="role-badge nurture">养号</span> {{ row.nurtureAccount }}</div>
                  <div><span class="role-badge new">新号</span> {{ row.newAccount }}</div>
                </template>
              </el-table-column>
              <el-table-column label="所在容器 / 设备" min-width="200">
                <template #default="{ row }">
                  <div>养号：{{ row.nurtureContainer || '-' }} · {{ row.nurtureSerial || '-' }}</div>
                  <div>新号：{{ row.newContainer || '-' }} · {{ row.newSerial || '-' }}</div>
                </template>
              </el-table-column>
              <el-table-column label="状态" width="100" align="center">
                <template #default="{ row }"><el-tag size="small" :type="sessionStatusTag(row.status)">{{ sessionStatusText(row.status) }}</el-tag></template>
              </el-table-column>
              <el-table-column label="尝试次数" width="90" align="center"><template #default="{ row }">{{ row.attempt || 1 }}</template></el-table-column>
              <el-table-column label="消息 / 目标轮数" width="125" align="center">
                <template #default="{ row }">{{ row.chatCount || 0 }} / {{ row.roundTarget || 0 }}</template>
              </el-table-column>
              <el-table-column label="开始 / 结束" min-width="180">
                <template #default="{ row }">
                  <div>{{ formatDate(row.startedAt) }}</div>
                  <div class="muted">结束：{{ formatDate(row.endedAt) }}</div>
                </template>
              </el-table-column>
              <el-table-column prop="failureReason" label="结果说明" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ row.failureReason || '-' }}</template></el-table-column>
              <el-table-column label="操作" width="100" fixed="right">
                <template #default="{ row }"><el-button link type="primary" size="small" @click="openMessages(row)">查看消息</el-button></template>
              </el-table-column>
            </el-table>
            <div class="pager">
              <el-pagination v-model:current-page="sessionPage" v-model:page-size="sessionPageSize" :page-sizes="[20, 50, 100]" :total="sessionTotal" layout="total, sizes, prev, pager, next" @size-change="handleSessionSizeChange" @current-change="fetchSessions" />
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </el-drawer>

    <!-- 会话消息 -->
    <el-dialog v-model="messagesVisible" :title="messagesTitle" width="920px" destroy-on-close>
      <el-table :data="messages" border stripe v-loading="messagesLoading" empty-text="暂无消息">
        <el-table-column label="轮次 / 序号" width="110" align="center">
          <template #default="{ row }">第 {{ row.round || 0 }} 轮 · #{{ row.sequence || 0 }}</template>
        </el-table-column>
        <el-table-column label="方向" width="110" align="center">
          <template #default="{ row }">{{ messageDirection(row) }}</template>
        </el-table-column>
        <el-table-column prop="fromAccount" label="发送方" min-width="130" />
        <el-table-column prop="toAccount" label="接收方" min-width="130" />
        <el-table-column prop="content" label="消息内容" min-width="220" show-overflow-tooltip />
        <el-table-column label="状态" width="95" align="center">
          <template #default="{ row }"><el-tag size="small" :type="statusTagOf(messageStatusMap, row.status)">{{ statusTextOf(messageStatusMap, row.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="发送时间" min-width="160"><template #default="{ row }">{{ formatDate(row.sentAt) }}</template></el-table-column>
        <el-table-column prop="errorMsg" label="失败原因" min-width="160" show-overflow-tooltip><template #default="{ row }">{{ row.errorMsg || '-' }}</template></el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="messagePage" v-model:page-size="messagePageSize" :page-sizes="[20, 50, 100]" :total="messageTotal" layout="total, sizes, prev, pager, next" @size-change="handleMessageSizeChange" @current-change="fetchMessages" />
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, RefreshRight, Search } from '@element-plus/icons-vue'
import api from '@/api'
import deviceNurtureApi from '@/api/deviceNurture'

const maxMatchesPerNew = 200
const maxCycleDays = 365

const taskStatusMap = {
  pending: { text: '待启动', type: 'info' },
  running: { text: '运行中', type: 'success' },
  paused: { text: '已暂停', type: 'warning' },
  stopped: { text: '已停止', type: 'info' },
  completed: { text: '已完成', type: 'primary' },
}
const pairingStatusMap = {
  pending: { text: '待开始', type: 'info' },
  active: { text: '进行中', type: 'primary' },
  completed: { text: '已完成', type: 'success' },
  failed: { text: '失败', type: 'danger' },
  expired: { text: '已过期', type: 'warning' },
  cancelled: { text: '已取消', type: 'info' },
}
const sessionStatusMap = {
  active: { text: '进行中', type: 'warning' },
  perfect: { text: '完美', type: 'primary' },
  success: { text: '成功', type: 'success' },
  failed: { text: '失败', type: 'danger' },
}
// 旧版本会话状态仅用于历史数据显示：completed 即完成全部轮数（完美），其余按失败归类。
const legacySessionStatusMap = {
  completed: sessionStatusMap.perfect,
  cancelled: sessionStatusMap.failed,
  expired: sessionStatusMap.failed,
}
const messageStatusMap = {
  queued: { text: '待发送', type: 'warning' },
  sent: { text: '已发送', type: 'success' },
  failed: { text: '发送失败', type: 'danger' },
}
const languageMap = { pt: 'Português (pt)', en: 'English (en)', zh: '中文 (zh)' }

const statusText = (status) => taskStatusMap[status]?.text || status || '-'
const statusTag = (status) => taskStatusMap[status]?.type || 'info'
const statusTextOf = (map, status) => map[status]?.text || status || '-'
const statusTagOf = (map, status) => map[status]?.type || 'info'
const pairingStatusText = (row) => {
  if (row?.status === 'pending' && Number(row.retryCount || 0) > 0) return '待重试'
  return statusTextOf(pairingStatusMap, row?.status)
}
const sessionStatusMeta = (status) => sessionStatusMap[status] || legacySessionStatusMap[status] || { text: status || '-', type: 'info' }
const sessionStatusText = (status) => sessionStatusMeta(status).text
const sessionStatusTag = (status) => sessionStatusMeta(status).type
const languageLabel = (language) => languageMap[language] || language || '-'
const formatDate = (value) => {
  if (!value || String(value).startsWith('0001-01-01')) return '-'
  const date = dayjs(value)
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm:ss') : '-'
}
const errorMessage = (error, fallback) => error?.response?.data?.message || error?.message || fallback

// 与后端 models.NormalizeWSStatus 保持一致：normal / registered / 正常 均视为 WS 状态正常。
const normalizeWSStatus = (status) => {
  const value = String(status ?? '').trim().toLowerCase()
  if (['normal', 'registered', '正常'].includes(value)) return 'normal'
  return value || 'abnormal'
}
// 与后端 utils.NormalizeRegistrationNumber 保持一致：去掉 +、空白及常见号码分隔符。
const normalizeAccount = (number) => String(number ?? '').replace(/[+＋\-–—().\s]/g, '')
const dailySessionsList = (row) => (Array.isArray(row?.newDailySessions) ? row.newDailySessions.map((item) => Number(item)) : [])
const dailySessionsSummary = (row) => {
  const list = dailySessionsList(row)
  if (!list.length) return '-'
  const first = list[0]
  if (list.every((item) => item === first)) return `每新号 ${first} 次/天（共 ${list.length} 天）`
  const min = Math.min(...list)
  const max = Math.max(...list)
  return `每新号 ${min}-${max} 次/天（逐日配置 ${list.length} 天）`
}
const dailySessionsPlan = (row) => {
  const list = dailySessionsList(row)
  if (!list.length) return '-'
  const groups = []
  let start = 0
  for (let index = 1; index <= list.length; index += 1) {
    if (index === list.length || list[index] !== list[start]) {
      const range = start === index - 1 ? `第${start + 1}天` : `第${start + 1}-${index}天`
      groups.push(`${range} ${list[start]} 次`)
      start = index
    }
  }
  return groups.join('；')
}

const pairingSummary = (row) => {
  const s = row.stats || {}
  return `配对 ${s.totalPairs || 0}（完成 ${s.completedPairs || 0} / 进行中 ${s.activePairs || 0} / 等待 ${s.pendingPairs || 0} / 异常 ${Number(s.failedPairs || 0) + Number(s.expiredPairs || 0) + Number(s.cancelledPairs || 0)}）`
}
const sessionSummary = (row) => {
  const s = row.stats || {}
  const perfect = Number(s.perfectSessions ?? s.completedSessions ?? 0)
  return `会话 活跃 ${s.activeSessions || 0} / 完美 ${perfect} / 成功 ${s.successSessions || 0} / 失败 ${s.failedSessions || 0}`
}
const messageSummary = (row) => {
  const s = row.stats || {}
  return `消息 成功 ${s.messagesSent || 0} / 排队 ${s.messagesQueued || 0} / 失败 ${s.messagesFailed || 0}`
}
const taskProgress = (row) => {
  const s = row.stats || {}
  const totalPairs = Number(s.totalPairs || 0)
  if (!totalPairs) return 0
  const done = Number(s.completedPairs || 0) + Number(s.failedPairs || 0) + Number(s.expiredPairs || 0) + Number(s.cancelledPairs || 0)
  return Math.min(100, Math.round((done / totalPairs) * 100))
}

// ---------- 任务列表 ----------
const tasks = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const loading = ref(false)
const filters = reactive({ status: '', keyword: '' })

const fetchTasks = async () => {
  loading.value = true
  try {
    const res = await deviceNurtureApi.getTasks({
      status: filters.status || undefined,
      keyword: filters.keyword || undefined,
      page: page.value,
      page_size: pageSize.value,
    })
    tasks.value = res.data?.data || []
    total.value = Number(res.data?.total || 0)
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载任务列表失败'))
  } finally {
    loading.value = false
  }
}
const search = () => { page.value = 1; fetchTasks() }
const resetFilters = () => { filters.status = ''; filters.keyword = ''; page.value = 1; fetchTasks() }
const handleTaskSizeChange = () => { page.value = 1; fetchTasks() }

const actionText = { start: '启动', pause: '暂停', resume: '恢复', stop: '停止' }
const actionConfirm = {
  start: '启动后会按配置生成会话并优先安排可开机的会话，确认启动吗？',
  pause: '暂停后不会新建会话，已创建的会话在暂停期间不计入期限，确认暂停吗？',
  resume: '恢复后会顺延周期、会话期限和未到期冷却时间，确认恢复吗？',
  stop: '停止后任务不可恢复，运行中的会话会结束，未完成的配对会取消，确认停止吗？',
}
const runAction = async (row, action) => {
  try {
    await ElMessageBox.confirm(actionConfirm[action] || `确认${actionText[action]}任务“${row.name}”吗？`, `${actionText[action]}任务`, {
      type: action === 'stop' ? 'warning' : 'info',
      confirmButtonText: actionText[action],
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await deviceNurtureApi[`${action}Task`](row.id)
    ElMessage.success(`任务已${actionText[action]}`)
    fetchTasks()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${actionText[action]}任务失败`))
    fetchTasks()
  }
}
const removeTask = async (row) => {
  try {
    await ElMessageBox.confirm(`删除任务“${row.name}”后，该任务的配对、会话及消息记录将一并删除且不可恢复，确认删除吗？`, '删除任务', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await deviceNurtureApi.deleteTask(row.id)
    ElMessage.success('任务已删除')
    if (tasks.value.length === 1 && page.value > 1) page.value -= 1
    fetchTasks()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除任务失败'))
    fetchTasks()
  }
}

// ---------- 创建任务 ----------
const defaultForm = () => ({
  name: '',
  language: 'pt',
  nurtureContainers: [],
  newContainers: [],
  matchesPerNew: 50,
  nurtureCycleDays: 7,
  newDailySessions: Array(7).fill(Math.ceil(50 / 7)),
  nurtureCooldownMin: 30,
  nurtureCooldownMax: 60,
  newCooldownMin: 20,
  newCooldownMax: 40,
  minDelay: 30,
  maxDelay: 60,
  minRounds: 3,
  maxRounds: 4,
  maxConcurrent: 4,
  firstReceiptMinutes: 5,
  matchTimeoutMinutes: 30,
})
const form = reactive(defaultForm())
const formRef = ref()
const createVisible = ref(false)
const creating = ref(false)
const dailySessionMax = computed(() => {
  const value = Number(form.matchesPerNew)
  return Number.isInteger(value) && value >= 1 && value <= maxMatchesPerNew ? value : maxMatchesPerNew
})
const dailySessionsTotal = computed(() => {
  const list = Array.isArray(form.newDailySessions) ? form.newDailySessions : []
  return list.reduce((sum, item) => sum + (Number.isFinite(Number(item)) ? Number(item) : 0), 0)
})
const containers = ref([])
const containersLoading = ref(false)
const accountPreview = reactive({ nurture: [], new: [] })
const accountPreviewLoading = ref(false)
const accountPreviewReady = ref(false)
let accountRequestId = 0
let containerAccountsCache = new Map()

const requiredArray = (message) => [{ type: 'array', required: true, min: 1, message, trigger: 'change' }]
const positiveIntegerInRange = (value, min, max) => {
  const number = Number(value)
  return Number.isInteger(number) && number >= min && number <= max
}
const validateMatchesPerNew = (_rule, value, callback) => {
  if (!positiveIntegerInRange(value, 1, maxMatchesPerNew)) {
    callback(new Error(`每新号匹配数 n 必须为 1-${maxMatchesPerNew} 的整数（建议 50-200）`))
    return
  }
  callback()
}
const validateNurtureCycleDays = (_rule, value, callback) => {
  if (!positiveIntegerInRange(value, 1, maxCycleDays)) {
    callback(new Error(`养号周期必须为 1-${maxCycleDays} 天的整数`))
    return
  }
  if (positiveIntegerInRange(form.matchesPerNew, 1, maxMatchesPerNew) && Number(value) > Number(form.matchesPerNew)) {
    callback(new Error('养号周期天数不能大于每新号匹配数 n（每天至少安排 1 次会话）'))
    return
  }
  callback()
}
const validateDailySessions = (_rule, value, callback) => {
  if (!positiveIntegerInRange(form.nurtureCycleDays, 1, maxCycleDays) || !positiveIntegerInRange(form.matchesPerNew, 1, maxMatchesPerNew)) {
    callback()
    return
  }
  if (!Array.isArray(value) || value.length !== Number(form.nurtureCycleDays)) {
    callback(new Error('新号每日会话数需按养号周期天数逐日配置'))
    return
  }
  const matchesPerNew = Number(form.matchesPerNew)
  const invalidIndex = value.findIndex((item) => !positiveIntegerInRange(item, 1, matchesPerNew))
  if (invalidIndex >= 0) {
    callback(new Error(`第 ${invalidIndex + 1} 天的新号每日会话数必须为 1-${matchesPerNew} 的整数（不能超过每新号匹配数）`))
    return
  }
  const total = value.reduce((sum, item) => sum + Number(item), 0)
  if (total < matchesPerNew) {
    callback(new Error(`养号周期内新号每日会话数合计不足：当前合计 ${total}，每个新号需完成 ${matchesPerNew} 个配对，请调高每日会话数或缩短养号周期`))
    return
  }
  callback()
}
const rules = {
  name: [{ required: true, whitespace: true, message: '请输入任务名称', trigger: 'blur' }],
  nurtureContainers: requiredArray('请选择养号容器'),
  newContainers: requiredArray('请选择新号容器'),
  matchesPerNew: [{ validator: validateMatchesPerNew, trigger: ['blur', 'change'] }],
  nurtureCycleDays: [{ validator: validateNurtureCycleDays, trigger: ['blur', 'change'] }],
  newDailySessions: [{ validator: validateDailySessions, trigger: 'change' }],
}

const containerLabel = (c) => {
  const info = []
  if (c.onlineCount != null || c.onlineLimit != null) info.push(`在线 ${c.onlineCount ?? '-'}/${c.onlineLimit ?? '-'}`)
  if (c.availableSlots != null) info.push(`可开 ${c.availableSlots}`)
  return info.length ? `${c.containerNumber}（${info.join('，')}）` : c.containerNumber
}

const fetchContainers = async () => {
  containersLoading.value = true
  try {
    const res = await api.get('/containers/list')
    containers.value = Array.isArray(res.data) ? res.data : []
  } catch (error) {
    ElMessage.warning(`加载容器列表失败：${errorMessage(error, '请稍后重试')}`)
  } finally {
    containersLoading.value = false
  }
}

const fetchContainerAccounts = async (containerNumber) => {
  if (containerAccountsCache.has(containerNumber)) return containerAccountsCache.get(containerNumber)
  const numbers = []
  const seen = new Set()
  const pageSize = 500
  let currentPage = 1
  let totalCount = 0
  while (currentPage <= 30) {
    const res = await api.get('/devices/list', { params: { containerNumber, page: currentPage, page_size: pageSize } })
    const payload = res.data || {}
    const list = payload.data || []
    for (const device of list) {
      if (normalizeWSStatus(device.wsStatus) !== 'normal') continue
      const account = normalizeAccount(device.wsNumber)
      if (!account || seen.has(account)) continue
      seen.add(account)
      numbers.push(account)
    }
    totalCount = Number(payload.total || payload.pageSize || 0)
    if (!list.length || (totalCount && currentPage * pageSize >= totalCount) || list.length < pageSize) break
    currentPage += 1
  }
  containerAccountsCache.set(containerNumber, numbers)
  return numbers
}

const collectPreviewAccounts = (byContainer, containerList) => {
  const seen = new Set()
  const accounts = []
  for (const container of containerList) {
    for (const account of byContainer.get(container) || []) {
      if (seen.has(account)) continue
      seen.add(account)
      accounts.push(account)
    }
  }
  return accounts
}

const loadAccountPreview = async () => {
  const selected = [...new Set([...form.nurtureContainers, ...form.newContainers])]
  const requestId = ++accountRequestId
  accountPreviewReady.value = false
  if (!selected.length) {
    accountPreview.nurture = []
    accountPreview.new = []
    accountPreviewReady.value = true
    accountPreviewLoading.value = false
    return
  }
  accountPreviewLoading.value = true
  try {
    const groups = await Promise.all(selected.map(async (container) => [container, await fetchContainerAccounts(container)]))
    if (requestId !== accountRequestId) return
    const byContainer = new Map(groups)
    accountPreview.nurture = collectPreviewAccounts(byContainer, form.nurtureContainers)
    accountPreview.new = collectPreviewAccounts(byContainer, form.newContainers)
    accountPreviewReady.value = true
  } catch (error) {
    if (requestId === accountRequestId) ElMessage.warning(`加载容器正常账号失败：${errorMessage(error, '请稍后重试')}`)
  } finally {
    if (requestId === accountRequestId) accountPreviewLoading.value = false
  }
}

watch(
  () => `${form.nurtureContainers.join('|')}##${form.newContainers.join('|')}`,
  () => { loadAccountPreview() }
)

watch(
  () => form.nurtureCycleDays,
  (days) => {
    const size = Number(days)
    if (!Number.isFinite(size) || size < 1 || size > maxCycleDays) return
    const current = Array.isArray(form.newDailySessions) ? form.newDailySessions : []
    if (current.length === size) return
    if (current.length < size) {
      const fill = current.length ? Number(current[current.length - 1]) || 1 : 2
      form.newDailySessions = [...current, ...Array(size - current.length).fill(fill)]
    } else {
      form.newDailySessions = current.slice(0, size)
    }
    if (createVisible.value && formRef.value) {
      nextTick(() => {
        formRef.value?.validateField('newDailySessions')?.catch(() => {})
      })
    }
  }
)
watch(
  () => form.matchesPerNew,
  () => {
    if (!createVisible.value || !formRef.value) return
    nextTick(() => {
      formRef.value?.validateField('nurtureCycleDays')?.catch(() => {})
      formRef.value?.validateField('newDailySessions')?.catch(() => {})
    })
  }
)

const openCreate = async () => {
  Object.assign(form, defaultForm())
  accountPreview.nurture = []
  accountPreview.new = []
  accountPreviewReady.value = false
  accountPreviewLoading.value = false
  accountRequestId += 1
  containerAccountsCache = new Map()
  createVisible.value = true
  await fetchContainers()
  nextTick(() => formRef.value?.clearValidate())
}

const crossFieldError = () => {
  if (form.nurtureContainers.some((container) => form.newContainers.includes(container))) return '养号容器与新号容器不能重叠'
  if (!positiveIntegerInRange(form.matchesPerNew, 1, maxMatchesPerNew)) return `每新号匹配数 n 必须为 1-${maxMatchesPerNew} 的整数（建议 50-200）`
  if (!positiveIntegerInRange(form.nurtureCycleDays, 1, maxCycleDays)) return `养号周期必须为 1-${maxCycleDays} 天的整数`
  if (accountPreviewReady.value) {
    if (!accountPreview.nurture.length) return '所选养号容器内没有 WS 状态正常的养号账号'
    if (!accountPreview.new.length) return '所选新号容器内没有 WS 状态正常的新号账号'
    if (accountPreview.nurture.some((account) => accountPreview.new.includes(account))) return '养号账号与新号账号不能重叠（存在跨容器重复账号）'
    if (accountPreview.nurture.length < form.matchesPerNew) {
      return `所选养号容器内 WS 状态正常账号不足：每个新号需要匹配 ${form.matchesPerNew} 个养号账号，当前只有 ${accountPreview.nurture.length} 个`
    }
  }
  if (form.nurtureCycleDays > form.matchesPerNew) return '养号周期天数不能大于每新号匹配数 n（每天至少安排 1 次会话）'
  if (!Array.isArray(form.newDailySessions) || form.newDailySessions.length !== Number(form.nurtureCycleDays)) return '新号每日会话数需按养号周期天数逐日配置'
  if (form.newDailySessions.some((item) => !positiveIntegerInRange(item, 1, form.matchesPerNew))) return `每日会话数必须为 1-${form.matchesPerNew} 之间的整数（不能超过每新号匹配数）`
  const dailyTotal = form.newDailySessions.reduce((sum, item) => sum + Number(item), 0)
  if (dailyTotal < Number(form.matchesPerNew)) {
    return `养号周期内新号每日会话数合计不足：当前合计 ${dailyTotal}，每个新号需完成 ${form.matchesPerNew} 个配对，请调高每日会话数或缩短养号周期`
  }
  if (form.nurtureCooldownMax < form.nurtureCooldownMin) return '养号间隔最大值不能小于最小值'
  if (form.newCooldownMax < form.newCooldownMin) return '新号间隔最大值不能小于最小值'
  if (form.maxDelay < form.minDelay) return '消息间隔最大值不能小于最小值'
  if (form.maxRounds < form.minRounds) return '对话轮数最大值不能小于最小值'
  if (form.firstReceiptMinutes > form.matchTimeoutMinutes) return '首条消息确认期限不能大于单个匹配总期限'
  return ''
}

const submitCreate = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  const error = crossFieldError()
  if (error) {
    ElMessage.warning(error)
    return
  }
  creating.value = true
  try {
    const payload = JSON.parse(JSON.stringify(form))
    await deviceNurtureApi.createTask(payload)
    ElMessage.success('真机养号任务创建成功')
    createVisible.value = false
    page.value = 1
    fetchTasks()
  } catch (err) {
    ElMessage.error(errorMessage(err, '创建任务失败'))
  } finally {
    creating.value = false
  }
}

// ---------- 任务详情 ----------
const detailVisible = ref(false)
const detailTask = ref(null)
const detailLoading = ref(false)
const detailTab = ref('pairings')
const pairings = ref([])
const pairingTotal = ref(0)
const pairingPage = ref(1)
const pairingPageSize = ref(20)
const pairingLoading = ref(false)
const pairingStatus = ref('')
const sessions = ref([])
const sessionTotal = ref(0)
const sessionPage = ref(1)
const sessionPageSize = ref(20)
const sessionLoading = ref(false)
const sessionStatus = ref('')

const fetchTaskDetail = async (id) => {
  if (!id) return
  detailLoading.value = true
  try {
    const res = await deviceNurtureApi.getTaskDetail(id)
    if (res.data) detailTask.value = res.data
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载任务详情失败'))
  } finally {
    detailLoading.value = false
  }
}
const fetchPairings = async () => {
  if (!detailTask.value?.id) return
  pairingLoading.value = true
  try {
    const res = await deviceNurtureApi.getPairings(detailTask.value.id, {
      status: pairingStatus.value || undefined,
      page: pairingPage.value,
      page_size: pairingPageSize.value,
    })
    pairings.value = res.data?.data || []
    pairingTotal.value = Number(res.data?.total || 0)
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载配对列表失败'))
  } finally {
    pairingLoading.value = false
  }
}
const fetchSessions = async () => {
  if (!detailTask.value?.id) return
  sessionLoading.value = true
  try {
    const res = await deviceNurtureApi.getSessions(detailTask.value.id, {
      status: sessionStatus.value || undefined,
      page: sessionPage.value,
      page_size: sessionPageSize.value,
    })
    sessions.value = res.data?.data || []
    sessionTotal.value = Number(res.data?.total || 0)
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载会话列表失败'))
  } finally {
    sessionLoading.value = false
  }
}
const fetchDetailTab = () => {
  if (detailTab.value === 'pairings') return fetchPairings()
  return fetchSessions()
}
const refreshDetail = () => {
  if (!detailTask.value?.id) return
  fetchTaskDetail(detailTask.value.id)
  fetchPairings()
  fetchSessions()
}
const handlePairingFilterChange = () => { pairingPage.value = 1; fetchPairings() }
const handleSessionFilterChange = () => { sessionPage.value = 1; fetchSessions() }
const handlePairingSizeChange = () => { pairingPage.value = 1; fetchPairings() }
const handleSessionSizeChange = () => { sessionPage.value = 1; fetchSessions() }

const openDetail = async (row) => {
  detailTask.value = row
  detailTab.value = 'pairings'
  pairingStatus.value = ''
  sessionStatus.value = ''
  pairingPage.value = 1
  sessionPage.value = 1
  pairings.value = []
  sessions.value = []
  pairingTotal.value = 0
  sessionTotal.value = 0
  detailVisible.value = true
  await Promise.all([fetchTaskDetail(row.id), fetchPairings(), fetchSessions()])
}

// ---------- 会话消息 ----------
const messagesVisible = ref(false)
const messagesLoading = ref(false)
const messages = ref([])
const messageTotal = ref(0)
const messagePage = ref(1)
const messagePageSize = ref(20)
const messageSession = ref(null)
const messagesTitle = computed(() => (messageSession.value
  ? `会话消息 - 养号 ${messageSession.value.nurtureAccount} → 新号 ${messageSession.value.newAccount}`
  : '会话消息'))
const messageDirection = (row) => {
  if (row.fromRole === 'nurture') return '养号 → 新号'
  if (row.fromRole === 'new') return '新号 → 养号'
  return '-'
}
const fetchMessages = async () => {
  if (!messageSession.value?.id) return
  messagesLoading.value = true
  try {
    const res = await deviceNurtureApi.getMessages(messageSession.value.id, {
      page: messagePage.value,
      page_size: messagePageSize.value,
    })
    messages.value = res.data?.data || []
    messageTotal.value = Number(res.data?.total || 0)
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载会话消息失败'))
  } finally {
    messagesLoading.value = false
  }
}
const openMessages = async (session) => {
  messageSession.value = session
  messages.value = []
  messageTotal.value = 0
  messagePage.value = 1
  messagesVisible.value = true
  await fetchMessages()
}
const handleMessageSizeChange = () => { messagePage.value = 1; fetchMessages() }

let refreshTimer = null
onMounted(() => {
  fetchTasks()
  refreshTimer = setInterval(() => {
    if (!loading.value && !createVisible.value && !detailVisible.value && !messagesVisible.value) fetchTasks()
  }, 5000)
})
onBeforeUnmount(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})
</script>

<style scoped>
.device-nurture { min-height: 100%; }
.page-card { margin-bottom: 16px; }
.page-toolbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.page-toolbar h3 { margin: 0 0 6px; font-size: 18px; }
.page-toolbar p { margin: 0; color: var(--muted, #9aa2af); font-size: 13px; line-height: 1.6; }
.toolbar-actions { display: flex; gap: 8px; flex-shrink: 0; }
.filter-card { margin-bottom: 16px; }
.table-title { display: flex; justify-content: space-between; align-items: center; }
.table-title span:last-child { color: var(--el-text-color-secondary); font-size: 13px; }
.task-name { font-weight: 600; margin-bottom: 6px; word-break: break-all; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.5; }
.role-line { display: flex; align-items: flex-start; gap: 6px; margin-bottom: 4px; }
.role-text { word-break: break-all; }
.role-badge { display: inline-block; flex-shrink: 0; padding: 0 6px; border-radius: 4px; font-size: 12px; line-height: 20px; color: #fff; }
.role-badge.nurture { background: #409eff; }
.role-badge.new { background: #67c23a; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
.create-form { padding-right: 8px; }
.form-section-title { display: flex; align-items: flex-start; gap: 8px; font-weight: 600; font-size: 14px; line-height: 1.5; color: var(--el-text-color-primary); margin: 6px 0 14px; padding-left: 8px; border-left: 3px solid var(--el-color-primary); }
.section-title-text { flex-shrink: 0; }
.section-hint { font-weight: 400; font-size: 12px; line-height: 1.6; color: var(--el-text-color-secondary); padding-top: 1px; }
.field-tip { margin: -8px 0 8px 136px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; }
.account-preview { display: flex; flex-direction: column; gap: 2px; line-height: 1.4; }
.account-count { font-weight: 600; color: var(--el-text-color-primary); }
.unit-field { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; }
.unit-field :deep(.el-input-number) { flex: 1; width: auto; min-width: 0; }
.unit-label { flex-shrink: 0; min-width: 12px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1; }
.pairing-note { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 18px; padding: 8px 12px; border: 1px solid var(--el-border-color-lighter); border-radius: 6px; background: var(--el-fill-color-lighter); color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.55; }
.pairing-note-title { flex-shrink: 0; color: var(--el-text-color-primary); font-weight: 600; }
.param-note { margin-bottom: 18px; padding: 8px 12px; border: 1px dashed var(--el-border-color); border-radius: 6px; background: var(--el-fill-color-lighter); color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.55; }
.daily-schedule-item { display: block; }
.daily-schedule-item :deep(.el-form-item__label) { display: flex; justify-content: flex-start; width: auto !important; height: auto; margin-bottom: 6px; padding: 0; line-height: 20px; }
.daily-schedule-item :deep(.el-form-item__content) { display: block; margin-left: 0 !important; line-height: 1.5; }
.schedule-tip { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-bottom: 8px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; }
.schedule-total { display: inline-flex; align-items: center; min-height: 20px; padding: 0 8px; border-radius: 10px; background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 500; line-height: 20px; }
.schedule-total.is-invalid { background: var(--el-color-danger-light-9); color: var(--el-color-danger); }
.daily-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; max-height: 166px; overflow-y: auto; padding: 2px 4px 2px 0; }
.daily-item { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 5px 8px; border: 1px solid var(--el-border-color-lighter); border-radius: 6px; background: var(--el-fill-color-lighter); color: var(--el-text-color-secondary); font-size: 12px; white-space: nowrap; }
.daily-label { flex-shrink: 0; }
.daily-item :deep(.el-input-number) { flex: 1; width: auto; min-width: 0; }
.daily-item :deep(.el-input__inner) { text-align: center; }
.schedule-text { white-space: normal; line-height: 1.7; word-break: break-word; }
.detail-actions { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.detail-actions .muted { flex: 1; word-break: break-all; }
.detail-tabs { margin-top: 18px; }
.tab-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
@media (max-width: 1199px) {
  .daily-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .field-tip { margin-left: 0; }
  .daily-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
