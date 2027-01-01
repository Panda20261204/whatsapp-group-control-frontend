<template>
  <div class="chat">
    <!-- 工具栏 -->
    <div class="toolbar">
      <el-button v-if="chatMode !== 'device'" type="primary" @click="openCreateDialog">
        <el-icon>
          <Plus />
        </el-icon> 创建{{ chatMode === 'web' ? '网页' : '真机' }}互聊任务
      </el-button>
      <el-button v-if="chatMode === 'device'" @click="$router.push('/chat/device/test')">流程测试</el-button>
      <el-button v-if="chatMode === 'device' && tasks[0]" type="primary" plain @click="openEditDialog(tasks[0])">编辑每日配置</el-button>
      <el-button @click="fetchTasks">
        <el-icon>
          <Refresh />
        </el-icon> 刷新
      </el-button>
      <el-select v-model="filterStatus" placeholder="全部状态" clearable @change="fetchTasks"
        style="width:130px;margin-left:10px">
        <el-option label="全部" value="" />
        <template v-if="chatMode === 'device'">
          <el-option label="开启" value="enabled" />
          <el-option label="关闭" value="disabled" />
        </template>
        <template v-else>
          <el-option label="待执行" value="pending" />
          <el-option label="执行中" value="running" />
          <el-option label="已暂停" value="paused" />
          <el-option label="已完成" value="completed" />
          <el-option label="已停止" value="stopped" />
        </template>
      </el-select>
    </div>

    <!-- 真机互聊：按注册天数展示每日配置 -->
    <el-table v-if="chatMode === 'device'" class="chat-task-table" :data="dailyTaskRows" v-loading="loading" border style="width:100%">
      <el-table-column prop="day" label="注册第几天" min-width="110" align="center">
        <template #default="{ row }">第 {{ row.day }} 天</template>
      </el-table-column>
      <el-table-column label="参与WS号码" min-width="130" align="center">
        <template #default="{ row }"><el-button link type="primary" @click="showDailyAccounts(row)">{{ dailyParticipantCount(row) }} 个</el-button></template>
      </el-table-column>
      <el-table-column label="注册时间账号数" min-width="140" align="center">
        <template #default="{ row }"><el-button link type="info" @click="showDailyAccounts(row)">{{ dailyAccountCount(row) }} 个</el-button></template>
      </el-table-column>
      <el-table-column label="状态" min-width="100" align="center">
        <template #default="{ row }"><el-tag :type="row.daily.enabled ? 'success' : 'info'" size="small">{{ row.daily.enabled ? '开启' : '关闭' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="每账号最多会话" min-width="150" align="center">
        <template #default="{ row }">{{ row.daily.maxPairsPerAccount || '不限' }}</template>
      </el-table-column>
      <el-table-column label="单对重复上限" min-width="135" align="center">
        <template #default="{ row }">{{ row.daily.maxRepeatPairs || '不限' }}</template>
      </el-table-column>
      <el-table-column label="消息间隔（秒）" min-width="145" align="center">
        <template #default="{ row }">{{ row.daily.minDelay }}~{{ row.daily.maxDelay }}</template>
      </el-table-column>
      <el-table-column label="操作" min-width="260" fixed="right">
        <template #default="{ row }">
          <el-button size="small" type="primary" plain @click="showTaskDetail(row)">详情</el-button>
          <el-button size="small" :type="row.daily.enabled ? 'warning' : 'success'" @click="toggleDailyConfig(row)">{{ row.daily.enabled ? '关闭' : '开启' }}</el-button>
          <el-button v-if="!row.daily.enabled" size="small" type="primary" plain @click="openDailyEdit(row)">编辑</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-card v-if="chatMode === 'device'" class="registration-age-card" shadow="never">
      <template #header><div class="registration-age-title"><span>符合注册天数账号统计</span><small>仅统计符合该注册天数的候选账号，不代表已经参与互聊</small></div></template>
      <el-table :data="registrationAgeRows" border size="small">
        <el-table-column label="注册第几天" width="130" align="center"><template #default="{ row }">第 {{ row.day }} 天</template></el-table-column>
        <el-table-column label="符合注册天数账号数" min-width="180" align="center"><template #default="{ row }"><el-button link type="primary" @click="showDailyAccounts(row)">{{ dailyAccountCount(row) }} 个</el-button></template></el-table-column>
        <el-table-column label="实际参与互聊账号数" min-width="180" align="center"><template #default="{ row }">{{ dailyParticipantCount(row) }} 个</template></el-table-column>
        <el-table-column label="执行提示" min-width="260"><template #default="{ row }"><span :class="dailyExecutionHint(row).type">{{ dailyExecutionHint(row).text }}</span></template></el-table-column>
      </el-table>
    </el-card>

    <!-- 网页互聊：保持原有任务列表 -->
    <el-table v-else class="chat-task-table" :data="tasks" v-loading="loading" border @sort-change="handleTaskSortChange">
      <el-table-column prop="name" label="任务名称" min-width="140" sortable="custom">
        <template #default="{ row }">
          <span class="chat-task-name">
            <span v-if="chatMode === 'device_task'" class="chat-task-status-dot" :data-status="row.status"
              role="img" :aria-label="getStatusLabel(row.status)" :title="getStatusLabel(row.status)" />
            <span>{{ row.name }}</span>
          </span>
        </template>
      </el-table-column>
      <el-table-column :prop="chatMode !== 'web' ? 'containers' : 'accountGroup'" :label="chatMode !== 'web' ? '容器' : '账号分组'" width="160">
        <template #default="{ row }">
          <el-tag size="small" type="primary">
            {{ chatMode !== 'web' ? ((row.containers || []).join(',') || '-') : (row.accountGroup || '-') }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="chatMode === 'device' ? '参与WS号码' : '参与账号'" min-width="200">
        <template #default="{ row }">
          <el-tag v-for="(acc, index) in row.accounts.slice(0, 5)" :key="acc" size="small" style="margin:2px">
            {{ acc }}
          </el-tag>
          <el-tag v-if="row.accounts.length > 5" size="small" type="info" style="margin:2px">
            +{{ row.accounts.length - 5 }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="chatMode !== 'device_task'" prop="language" label="语言" min-width="70" sortable="custom">
        <template #default="{ row }">
          {{ getLanguageLabel(row.language) }}
        </template>
      </el-table-column>
      <el-table-column :label="chatMode === 'device_task' ? '单账号匹配间隔' : '配对间隔'" :width="chatMode === 'device_task' ? 150 : 110">
        <template #default="{ row }">
          <span style="font-size:13px;">
            {{ row.pairIntervalMin || 30 }}~{{ row.pairIntervalMax || 45 }}分钟
          </span>
        </template>
      </el-table-column>
      <el-table-column v-if="chatMode !== 'device_task'" label="会话上限" width="100" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.maxPairsPerAccount && row.maxPairsPerAccount > 0" size="small" type="primary">
            {{ row.maxPairsPerAccount }}
          </el-tag>
          <el-tag v-else size="small" type="info">不限</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="activeSessions" label="会话数" min-width="70" align="center" sortable="custom" />
      <el-table-column prop="totalMessages" label="消息数" min-width="70" align="center" sortable="custom" />
      <el-table-column prop="totalPairs" :label="chatMode === 'device_task' ? '互聊搭档' : '配对数'"
        :width="chatMode === 'device_task' ? 90 : 70" align="center" sortable="custom" />
      <el-table-column v-if="chatMode === 'device_task'" prop="language" label="语言" min-width="70" sortable="custom">
        <template #default="{ row }">
          {{ getLanguageLabel(row.language) }}
        </template>
      </el-table-column>
      <el-table-column v-if="chatMode !== 'device_task'" prop="status" label="状态" min-width="90" sortable="custom">
        <template #default="{ row }">
          <el-tag :type="getStatusType(row.status)" size="small">
            {{ getStatusLabel(row.status) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" min-width="150" sortable="custom">
        <template #default="{ row }">
          {{ formatTime(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="380" fixed="right">
        <template #default="{ row }">
          <el-button size="small" type="primary" @click="showTaskDetail(row)">详情</el-button>
          <el-button v-if="chatMode === 'web' && row.status === 'paused'" size="small" type="primary"
            @click="openManageAccounts(row)">管理账号</el-button>
          <el-button v-if="row.status === 'pending'" size="small" type="success"
            @click="handleStart(row)">启动</el-button>
          <el-button v-if="row.status === 'running'" size="small" type="warning"
            @click="handlePause(row)">暂停</el-button>
          <el-button v-if="row.status === 'paused'" size="small" type="success"
            @click="handleResume(row)">恢复</el-button>
          <el-button v-if="chatMode === 'web' && (row.status === 'running' || row.status === 'paused')" size="small" type="danger"
            @click="handleStop(row)">停止</el-button>
          <el-button v-if="chatMode !== 'device'" size="small" type="danger" plain @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 分页 -->
    <div v-if="chatMode !== 'device'" style="margin-top:20px;display:flex;justify-content:flex-end">
      <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="total"
        layout="total, sizes, prev, pager, next, jumper" @size-change="fetchTasks" @current-change="fetchTasks" />
    </div>

    <el-dialog v-model="dailyEditVisible" :title="`编辑第 ${dailyEditForm.day || '-'} 天配置`" width="520px">
      <el-form :model="dailyEditForm" label-width="130px">
        <el-form-item label="每账号最多会话"><el-input-number v-model="dailyEditForm.maxPairsPerAccount" :min="0" :max="100" /><span class="form-tip-inline">0 表示不限</span></el-form-item>
        <el-form-item label="单对重复上限"><el-input-number v-model="dailyEditForm.maxRepeatPairs" :min="0" :max="100" /><span class="form-tip-inline">0 表示不限</span></el-form-item>
        <el-form-item label="消息间隔（秒）"><div class="daily-range"><el-input-number v-model="dailyEditForm.minDelay" :min="1" :max="999" /><span>~</span><el-input-number v-model="dailyEditForm.maxDelay" :min="1" :max="999" /></div></el-form-item>
      </el-form>
      <template #footer><el-button @click="dailyEditVisible = false">取消</el-button><el-button type="primary" :loading="dailySaving" @click="saveDailyConfig">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="dailyAccountsVisible" :title="`互聊详情（${dailyAccountsRow?.accounts?.length || 0}个参与号码）`" width="980px">
      <div v-loading="dailyAccountsLoading" class="daily-chat-layout">
        <aside class="daily-chat-participants">
          <div class="daily-chat-panel-title">参与号码</div>
          <div v-if="dailyChatPairs.length" class="daily-chat-pairs">
            <div v-for="pair in dailyChatPairs" :key="pair.id" class="daily-chat-pair"><el-tag size="small">{{ pair.accountA }}</el-tag><span>↔</span><el-tag type="warning" size="small">{{ pair.accountB }}</el-tag></div>
          </div>
          <el-empty v-else description="暂无配对" :image-size="70" />
        </aside>
        <section class="daily-chat-panel">
          <div class="daily-chat-panel-title">WhatsApp 聊天</div>
          <div v-if="dailyChatMessages.length" class="daily-whatsapp-chat">
            <div v-for="message in dailyChatMessages" :key="message.id" class="daily-chat-message" :class="isDailyChatOutgoing(message) ? 'is-outgoing' : 'is-incoming'">
              <div class="daily-chat-bubble">
                <div class="daily-chat-sender">{{ message.fromAccount }}</div>
                <div class="daily-chat-text">{{ message.content }}</div>
                <div class="daily-chat-meta">
                  <span>{{ formatTime(message.sentAt || message.createdAt) }}</span>
                  <span class="daily-chat-status" :class="`status-${message.status}`">{{ getDailyChatStatusIcon(message.status) }} {{ getDailyChatStatusLabel(message.status) }}</span>
                  <span v-if="message.status === 'failed'" class="daily-chat-error">{{ message.errorMsg || message.errorMessage || '未知失败原因' }}</span>
                </div>
              </div>
            </div>
          </div>
          <el-empty v-if="!dailyChatMessages.length && !dailyAccountsLoading" description="暂无聊天内容" />
        </section>
      </div>
      <template #footer><el-button @click="dailyAccountsVisible = false">关闭</el-button></template>
    </el-dialog>

    <!-- ========================================== -->
    <!-- 创建任务对话框 -->
    <!-- ========================================== -->
    <el-dialog v-model="showCreateDialog" :title="editingTaskId ? '编辑真机互聊全局配置' : `创建${chatMode === 'web' ? '网页' : '真机'}互聊任务`" width="900px" :close-on-click-modal="false"
      class="create-chat-dialog">
      <el-steps v-if="chatMode === 'device' && !editingTaskId" :active="createStep" finish-status="success" align-center style="margin-bottom:26px;">
        <el-step title="基础配置" description="设置全局语言" />
        <el-step title="对话参数" description="设置消息和会话规则" />
      </el-steps>
      <el-form :model="createForm" label-width="120px" label-position="right">
        <!-- 基本信息 -->
        <div v-if="chatMode !== 'device' || createStep === 0" class="form-section">
          <div class="section-title">
            <span class="section-line"></span>
            基本信息
          </div>
          <el-form-item v-if="chatMode !== 'device'" label="任务名称" required>
            <el-input v-model="createForm.name" placeholder="请输入任务名称" size="large" />
          </el-form-item>
          <el-form-item v-if="chatMode === 'device_task'" label="容器" required>
            <el-select v-model="createForm.containers" multiple filterable placeholder="选择容器" style="width:100%" size="large">
              <el-option v-for="item in containers" :key="item.containerNumber" :value="item.containerNumber" :label="containerOptionLabel(item.containerNumber)" />
            </el-select>
            <el-alert v-if="createSelectedOccupiedContainers.length" class="container-occupancy-alert" type="warning" :closable="false" show-icon
              :title="`以下容器当前被占用：${occupiedContainersText(createSelectedOccupiedContainers)}。任务创建后需等待容器释放才能启动。`" />
          </el-form-item>
          <el-form-item v-if="chatMode === 'web'" label="账号分组" required>
            <el-select v-model="createForm.accountGroups" multiple placeholder="选择账号分组" style="width:100%" size="large">
              <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
                :value="item.name" />
            </el-select>
            <div class="form-tip">可选择多个分组，所有账号合并参与互聊</div>
          </el-form-item>
          <template v-if="chatMode === 'device'">
            <el-form-item label="任务范围">
              <el-tag type="primary">全局真机设备</el-tag>
              <div class="form-tip">自动使用所有容器中 WS 状态正常、环境有效且注册满 1–30 天的云手机。</div>
            </el-form-item>
            <el-form-item label="消息语言" required>
              <el-radio-group v-model="createForm.language" size="large">
                <el-radio-button value="zh">中文</el-radio-button>
                <el-radio-button value="en">English</el-radio-button>
                <el-radio-button value="pt">Português</el-radio-button>
              </el-radio-group>
              <el-button link type="primary" @click="openMessagePool(createForm.language)">查看文案</el-button>
            </el-form-item>
          </template>
          <template v-if="chatMode !== 'device'">
          <el-form-item label="消息语言">
            <el-radio-group v-model="createForm.language" size="large">
              <el-radio-button value="zh">中文</el-radio-button>
              <el-radio-button value="en">English</el-radio-button>
              <el-radio-button value="pt">Português</el-radio-button>
            </el-radio-group>
            <el-button link type="primary" @click="openMessagePool(createForm.language)">查看文案</el-button>
          </el-form-item>
          <el-form-item v-if="chatMode === 'web'" label="每账号最多会话数">
            <el-input-number v-model="createForm.maxPairsPerAccount" :min="0" :max="chatMode === 'device_task' ? 999 : 100" size="large" />
            <div class="form-tip">{{ chatMode === 'device_task' ? '每个账号在本任务中最多完成的会话总数，0 表示不限。' : '每个账号最多和 N 个不同账号会话，已配对过的账号可重复会话，0 表示不限。' }}</div>
          </el-form-item>
          <el-form-item v-if="chatMode === 'web'" label="单对重复上限">
            <el-input-number v-model="createForm.maxRepeatPairs" :min="0" :max="chatMode === 'device_task' ? 999 : 100" size="large" />
            <div class="form-tip">同一对账号最多完成的会话次数，0 表示不限。</div>
          </el-form-item>
          <el-form-item v-if="chatMode !== 'device_task'" label="国家限制">
            <el-tag type="success">仅允许同国家配对</el-tag>
            <div class="form-tip">不同国家的号码不会互聊；同国家号码仍按任务的联系人和执行模式规则配对。</div>
          </el-form-item>
          </template>
        </div>

        <!-- 对话参数 -->
        <div v-if="chatMode !== 'device' || createStep === 1" class="form-section">
          <div class="section-title">
            <span class="section-line"></span>
            对话参数
          </div>
          <template v-if="chatMode === 'device'">
            <el-form-item v-if="editingTaskId" label="消息语言">
              <el-radio-group v-model="createForm.language" size="large">
                <el-radio-button value="zh">中文</el-radio-button>
                <el-radio-button value="en">English</el-radio-button>
                <el-radio-button value="pt">Português</el-radio-button>
              </el-radio-group>
              <el-button link type="primary" @click="openMessagePool(createForm.language)">查看文案</el-button>
            </el-form-item>
            <div v-if="!editingTaskId" class="form-tip" style="margin-bottom:12px;">按 WS 注册天数配置每日规则，任务运行时自动使用对应天数的参数。</div>
            <el-table v-if="!editingTaskId" :data="createForm.dailyConfigs" border height="390" size="small">
              <el-table-column prop="day" label="注册第几天" min-width="92" fixed />
              <el-table-column label="状态" width="110">
                <template #default="scope"><div class="daily-status"><el-switch v-model="scope.row.enabled" /><span>{{ scope.row.enabled ? '启动' : '停止' }}</span></div></template>
              </el-table-column>
              <el-table-column label="每账号最多会话" width="160">
                <template #default="scope"><el-input-number v-model="scope.row.maxPairsPerAccount" :min="0" :max="100" controls-position="right" size="small" /></template>
              </el-table-column>
              <el-table-column label="单对重复上限" width="145">
                <template #default="scope"><el-input-number v-model="scope.row.maxRepeatPairs" :min="0" :max="100" controls-position="right" size="small" /></template>
              </el-table-column>
              <el-table-column label="消息间隔（秒）" width="245">
                <template #default="scope"><div class="daily-range"><el-input-number v-model="scope.row.minDelay" :min="1" :max="999" controls-position="right" size="small" /><span>~</span><el-input-number v-model="scope.row.maxDelay" :min="1" :max="999" controls-position="right" size="small" /></div></template>
              </el-table-column>
            </el-table>
            <div class="global-chat-config">
              <el-form-item label="全局配对间隔">
                <div class="range-wrapper">
                  <el-input-number v-model="createForm.pairIntervalMin" :min="1" :max="9999" size="large" />
                  <span class="range-sep">~</span>
                  <el-input-number v-model="createForm.pairIntervalMax" :min="1" :max="9999" size="large" />
                  <span class="range-unit">分钟</span>
                </div>
                <div class="form-tip">所有注册天数共用此配对间隔，不能按天单独设置。</div>
              </el-form-item>
              <el-form-item label="全局对话轮数">
                <div class="range-wrapper">
                  <el-input-number v-model="createForm.minRounds" :min="1" :max="999" size="large" />
                  <span class="range-sep">~</span>
                  <el-input-number v-model="createForm.maxRounds" :min="1" :max="999" size="large" />
                  <span class="range-unit">轮</span>
                </div>
              </el-form-item>
              <el-form-item label="全局最大并发">
                <div class="range-wrapper">
                  <el-input-number v-model="createForm.maxConcurrent" :min="1" :max="999" size="large" />
                  <span class="range-unit">同时进行的对话数</span>
                </div>
              </el-form-item>
            </div>
          </template>
          <template v-if="chatMode !== 'device'">
          <el-form-item v-if="chatMode === 'web'" label="发起概率">
            <div class="slider-wrapper">
              <el-slider v-model="createForm.initiateRate" :min="10" :max="100" :step="5" />
              <span class="slider-value">{{ createForm.initiateRate }}%</span>
            </div>
            <div class="form-tip">概率未命中时自动模拟填充</div>
          </el-form-item>
          <el-form-item v-if="chatMode === 'web'" label="回复概率">
            <div class="slider-wrapper">
              <el-slider v-model="createForm.replyRate" :min="10" :max="100" :step="5" />
              <span class="slider-value">{{ createForm.replyRate }}%</span>
            </div>
            <div class="form-tip">概率未命中时自动模拟填充</div>
          </el-form-item>
          <el-form-item label="消息间隔">
            <div class="range-wrapper">
              <el-input-number v-model="createForm.minDelay" :min="1" :max="999" size="large" style="width:130px;" />
              <span class="range-sep">~</span>
              <el-input-number v-model="createForm.maxDelay" :min="2" :max="999" size="large" style="width:130px;" />
              <span class="range-unit">秒</span>
            </div>
          </el-form-item>
          <el-form-item label="对话轮数">
            <div class="range-wrapper">
              <el-input-number v-model="createForm.minRounds" :min="1" :max="999" size="large" style="width:130px;" />
              <span class="range-sep">~</span>
              <el-input-number v-model="createForm.maxRounds" :min="2" :max="999" size="large" style="width:130px;" />
              <span class="range-unit">轮</span>
            </div>
          </el-form-item>
          <el-form-item v-if="chatMode === 'device_task'" label="单账号匹配间隔">
            <div class="range-wrapper device-match-interval">
              <el-input-number v-model="createForm.pairIntervalMin" :min="1" :max="9999" size="large" />
              <span class="range-sep">~</span>
              <el-input-number v-model="createForm.pairIntervalMax" :min="1" :max="9999" size="large" />
              <span class="range-unit">分钟</span>
            </div>
            <div class="form-tip">匹配结束后，双方分别在该范围内随机等待，再参与下一次匹配。</div>
          </el-form-item>
          <el-form-item v-if="chatMode === 'device_task'" label="首条消息确认期限">
            <el-input-number v-model="createForm.firstReceiptMinutes" :min="1" :max="9999" :precision="0" />
            <span class="range-unit">分钟</span>
          </el-form-item>
          <el-form-item v-if="chatMode === 'device_task'" label="单个匹配总期限">
            <el-input-number v-model="createForm.matchTimeoutMinutes" :min="1" :max="9999" :precision="0" />
            <span class="range-unit">分钟，暂停时间不计入</span>
          </el-form-item>
          <el-form-item label="最大并发">
            <div class="range-wrapper">
              <el-input-number v-model="createForm.maxConcurrent" :min="1" :max="999" size="large"
                style="width:130px;" />
              <span class="range-unit" style="margin-left:8px;">同时进行的对话数</span>
            </div>
          </el-form-item>
          </template>
        </div>

        <div v-if="chatMode === 'device_task'" class="form-section">
          <div class="section-title"><span class="section-line"></span>配对额度</div>
          <el-form-item label="单配对每周单日上限">
            <DeviceChatWeeklyLimitTable v-model="weeklyPairRepeatLimits" />
          </el-form-item>
          <DeviceChatQuotaTable v-model="deviceQuotaSchedule" />
        </div>
        <!-- 配对间隔 -->
        <div v-if="chatMode === 'web'" class="form-section">
          <div class="section-title">
            <span class="section-line"></span>
            配对间隔
          </div>
          <el-form-item label="配对间隔" v-if="createForm.accountGroups.length === 0">
            <div class="range-wrapper">
              <!-- 原本的全局配对间隔设置 -->
            </div>
            <div class="form-tip">请先选择账号分组，然后设置各个分组的专属间隔</div>
          </el-form-item>

          <!-- ✅ 新增：分组独立冷却配置 -->
          <template v-if="createForm.accountGroups.length > 0">
            <el-form-item v-for="group in createForm.accountGroups" :key="group" :label="`[${group}] 冷却间隔`">
              <div class="range-wrapper">
                <el-input-number v-model="createForm.groupCooldowns[group].min" :min="1" :max="9999" size="large"
                  controls-position="right" style="width: 130px;" />
                <span class="range-sep">~</span>
                <el-input-number v-model="createForm.groupCooldowns[group].max" :min="2" :max="9999" size="large"
                  controls-position="right" style="width: 130px;" />
                <span class="range-unit">分钟</span>
              </div>
              <div class="form-tip">账号完成对话后，在此范围内随机冷却</div>
            </el-form-item>
          </template>
        </div>
      </el-form>

      <template #footer>
        <div class="dialog-footer">
          <el-button @click="showCreateDialog = false" size="large">取消</el-button>
          <el-button v-if="chatMode === 'device' && !editingTaskId && createStep === 1" @click="createStep = 0" size="large">上一步</el-button>
          <el-button v-if="chatMode === 'device' && createStep === 0" type="primary" @click="goCreateNextStep" size="large">下一步</el-button>
          <el-button v-if="chatMode === 'device' && editingTaskId" type="primary" @click="handleSaveDailyConfigs" :loading="creating" size="large">保存配置</el-button>
          <el-button v-else-if="!editingTaskId" type="primary" @click="handleCreate" :loading="creating" size="large">
            {{ creating ? '创建中...' : '创建任务' }}
          </el-button>
        </div>
      </template>
    </el-dialog>

    <!-- ========================================== -->
    <!-- 管理账号对话框 -->
    <!-- ========================================== -->
    <el-dialog v-if="chatMode === 'web'" v-model="showManageDialog" title="管理账号" width="700px" :close-on-click-modal="false">
      <div v-if="manageTask">
        <!-- 当前账号 -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-weight:bold;">当前账号 ({{ manageTask.accounts?.length || 0 }})</span>
          <div style="display:flex;gap:8px;align-items:center;">
            <!-- ✅ 新增：按分组移除 -->
            <el-select v-model="removeFilterGroups" multiple placeholder="按分组移除" size="small" style="width:200px">
              <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
                :value="item.name" />
            </el-select>
            <el-button size="small" type="danger" :disabled="removeFilterGroups.length === 0"
              @click="handleRemoveByGroups" :loading="managingAccounts">
              移除分组 ({{ removeFilterGroups.length }})
            </el-button>

            <!-- 原有的按勾选移除 -->
            <el-button size="small" type="danger" :disabled="selectedRemove.length === 0" @click="handleRemoveAccounts"
              :loading="managingAccounts">
              移除选中 ({{ selectedRemove.length }})
            </el-button>
          </div>
        </div>

        <el-divider />

        <!-- 添加账号 -->
        <div>
          <div style="font-weight:bold;margin-bottom:6px;">添加账号</div>
          <el-form label-width="80px">
            <el-form-item label="分组">
              <el-select v-model="addAccountsGroup" multiple placeholder="选择分组（可选）" style="width:100%">
                <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
                  :value="item.name" />
              </el-select>
            </el-form-item>
            <el-form-item label="账号">
              <el-input v-model="addAccountsText" type="textarea" :rows="5" placeholder="每行一个手机号" />
            </el-form-item>
          </el-form>
        </div>
      </div>
      <template #footer>
        <el-button @click="showManageDialog = false">关闭</el-button>
        <el-button type="primary" @click="handleAddAccounts" :loading="managingAccounts">添加</el-button>
      </template>
    </el-dialog>

    <!-- ========================================== -->
    <!-- 任务详情对话框 -->
    <!-- ========================================== -->
    <el-dialog v-model="showDetailDialog" class="chat-detail-dialog" :title="chatMode === 'device' ? '任务详情' : `任务详情 - ${detailTask?.name || ''}`" width="1000px"
      :close-on-click-modal="false" @close="closeDetail">
      <div v-if="detailTask">
        <div class="chat-detail-hero">
          <div class="chat-detail-hero-main">
            <span class="chat-detail-kicker">{{ chatMode === 'web' ? '网页互聊任务' : '真机互聊任务' }}</span>
            <h3>{{ chatMode === 'device' ? '按注册天数自动执行' : (detailTask.name || '互聊任务') }}</h3>
            <p v-if="isUnstartedDeviceChat">任务尚未启动，可在下方核对容器、匹配时限和配对额度。</p>
            <p v-else>{{ chatMode === 'device' ? '实时查看账号状态、配对进度与对话结果' : '查看任务配对、会话和消息执行情况' }}</p>
          </div>
          <div class="chat-detail-hero-status">
            <el-tag :type="getStatusType(detailTask.status)" effect="dark">{{ getStatusLabel(detailTask.status) }}</el-tag>
            <span>更新于 {{ formatTime(detailTask.updatedAt || detailTask.createdAt) }}</span>
          </div>
        </div>
        <div v-if="isUnstartedDeviceChat" class="chat-detail-metrics">
          <div><span>任务账号</span><strong>{{ detailStatusAccounts.length }}</strong></div>
        </div>
        <div v-else class="chat-detail-metrics">
          <div><span>参与号码</span><strong>{{ detailParticipantAccounts.length }}</strong></div>
          <div>
            <span>{{ chatMode === 'device_task' ? '互聊搭档' : '互聊配对' }}</span>
            <strong>{{ chatMode === 'device_task' ? devicePartnerPairCount : (detailTask.totalPairs || 0) }}</strong>
          </div>
          <div><span>发送消息</span><strong>{{ detailTask.totalMessages || 0 }}</strong></div>
          <div><span>进行中会话</span><strong class="is-active">{{ activeSessions.length }}</strong></div>
        </div>
        <div v-if="chatMode === 'device'" class="detail-account-summary">
          <span>符合注册天数账号：<b>{{ detailRegistrationCandidates.length }}</b></span>
          <span>实际参与互聊账号：<b class="is-success">{{ detailParticipantAccounts.length }}</b></span>
          <span v-if="detailRegistrationCandidates.length < 2" class="is-warning">当前不足 2 个账号，无法配对</span>
        </div>
        <div v-if="!isUnstartedDeviceChat" class="chat-detail-flow" aria-label="互聊执行流程">
          <div class="chat-flow-step is-done"><i>1</i><span>账号同步</span></div>
          <b class="chat-flow-line"></b>
          <div class="chat-flow-step" :class="{ 'is-active': detailTask.status === 'running', 'is-done': (detailTask.totalPairs || 0) > 0 }"><i>2</i><span>配对账号</span></div>
          <b class="chat-flow-line"></b>
          <div class="chat-flow-step" :class="{ 'is-active': activeSessions.length > 0, 'is-done': (detailTask.totalMessages || 0) > 0 }"><i>3</i><span>发送消息</span></div>
          <b class="chat-flow-line"></b>
          <div class="chat-flow-step" :class="{ 'is-active': detailTask.status === 'completed' || detailTask.status === 'stopped' }"><i>4</i><span>执行结果</span></div>
        </div>
        <!-- 基本信息 - 4列 -->
        <el-descriptions :column="4" border size="small">
          <el-descriptions-item v-if="chatMode !== 'device'" label="任务名称">{{ detailTask.name }}</el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'device_task'" label="匹配时限">
            首条消息 {{ detailTask.firstReceiptMinutes || 2 }} 分钟内确认，单个匹配最多 {{ detailTask.matchTimeoutMinutes || 15 }} 分钟（不含暂停）
          </el-descriptions-item>
          <el-descriptions-item :label="chatMode !== 'web' ? '容器' : '账号分组'">
            <el-tag size="small" type="primary">{{ chatMode !== 'web' ? ((detailTask.containers || []).join(',') || '-') : (detailTask.accountGroup || '-') }}</el-tag>
            <el-button v-if="chatMode === 'device_task'" link type="primary" @click="openDeviceContainerEditor">编辑容器</el-button>
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(detailTask.status)" size="small">
              {{ getStatusLabel(detailTask.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="语言">{{ getLanguageLabel(detailTask.language) }}</el-descriptions-item>
          <el-descriptions-item v-if="chatMode !== 'device_task'" label="国家限制">
            <el-tag type="success" size="small">仅允许同国家配对</el-tag>
          </el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'web'" label="发起概率">{{ detailTask.initiateRate }}%</el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'web'" label="回复概率">{{ detailTask.replyRate }}%</el-descriptions-item>
          <el-descriptions-item v-if="chatMode !== 'device'" label="消息间隔">{{ detailTask.minDelay }}~{{ detailTask.maxDelay }}s</el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'device'" label="注册天数">
            {{ detailRegistrationDay ? `第 ${detailRegistrationDay} 天` : '按每日配置' }}
          </el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'device'" label="符合当前账号">
            {{ detailRegistrationCandidates.length }} 个
          </el-descriptions-item>
        </el-descriptions>

        <!-- ✅ 账号状态统计 -->
        <div
          style="margin-top:12px; display:flex; gap:16px; align-items:center; flex-wrap:wrap; padding: 8px 12px; background: #f8f9fa; border-radius: 4px; border: 1px solid #ebeef5; font-size: 13px;">
          <span style="font-weight:bold; color:#606266;">{{ chatMode !== 'web' ? 'WS 状态' : '账号统计:' }}</span>
          <span style="color:#606266;">总数: <strong>{{ detailStatusAccounts.length }}</strong></span>
          <template v-if="chatMode !== 'web'">
            <span style="color:#909399;">⚪ 未注册: <strong>{{ unregisteredCount }}</strong></span>
            <span style="color:#409eff;">🔵 注册中: <strong>{{ registeringCount }}</strong></span>
            <span v-if="birthdaySelectCount" style="color:#409eff;">🎂 选择生日: <strong>{{ birthdaySelectCount }}</strong></span>
            <span v-if="parentalLinkCount" style="color:#e6a23c;">👨‍👩‍👧 家长关联: <strong>{{ parentalLinkCount }}</strong></span>
            <span style="color:#67c23a;">🟢 正常: <strong>{{ normalCount }}</strong></span>
            <span style="color:#909399;">⚪ 登出: <strong>{{ logoutCount }}</strong></span>
            <span style="color:#f56c6c;">🚫 封禁: <strong>{{ bannedCount }}</strong></span>
            <span v-if="pendingReviewCount" style="color:#f56c6c;">📝 待审核: <strong>{{ pendingReviewCount }}</strong></span>
            <span v-if="inReviewCount" style="color:#f56c6c;">🔍 审核中: <strong>{{ inReviewCount }}</strong></span>
            <span style="color:#e6a23c;">🔇 禁言: <strong>{{ mutedCount }}</strong></span>
            <span v-if="appealingCount">申诉中 <strong>{{ appealingCount }}</strong></span>
            <span v-if="abnormalCount" style="color:#f56c6c;">异常 <strong>{{ abnormalCount }}</strong></span>
            <span v-if="unknownCount">未知 <strong>{{ unknownCount }}</strong></span>
          </template>
          <template v-else>
            <span style="color:#67c23a;">🟢 在线: <strong>{{ onlineCount }}</strong></span>
            <span style="color:#f56c6c;">🚫 封禁: <strong>{{ bannedCount }}</strong></span>
            <span style="color:#e6a23c;">⏳ 冷却中: <strong>{{ cooldownCount }}</strong></span>
            <span style="color:#909399;">⚪ 离线: <strong>{{ offlineCount }}</strong></span>
            <span style="color:#409eff;">🟡 登录中: <strong>{{ loggingCount }}</strong></span>
            <span style="color:#909399;">❓ 未知: <strong>{{ unknownCount }}</strong></span>
          </template>
        </div>
        <div v-if="chatMode === 'device_task'" style="margin-top:8px; display:flex; flex-wrap:wrap; gap:12px; padding:0 12px;">
          <span>设备已开机 {{ deviceAccountSummary.powered }}</span>
          <span>适配器在线 {{ deviceAccountSummary.agents }}</span>
          <span>环境有效 {{ deviceAccountSummary.valid }}</span>
        </div>
        <!-- ✅ 新增：分组冷却配置展示 -->
        <div v-if="chatMode === 'web'"
          style="margin-top: 8px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 12px; padding: 0 12px;">
          <span style="font-weight: bold; color: #606266;">冷却配置:</span>
          <template v-if="detailTask.groupCooldowns && Object.keys(detailTask.groupCooldowns).length > 0">
            <el-tag v-for="(conf, groupName) in detailTask.groupCooldowns" :key="groupName" size="small" type="warning"
              effect="plain" style="margin-right: 4px;">
              [{{ groupName }}] {{ conf.min }}~{{ conf.max }}分钟
            </el-tag>
          </template>
          <el-tag v-else size="small" type="info" effect="plain">
            全局统一: {{ detailTask.pairIntervalMin || 30 }}~{{ detailTask.pairIntervalMax || 45 }}分钟
          </el-tag>
        </div>
        <div v-if="chatMode === 'device_task'" class="device-chat-state-legend">
          <span><i class="device-chat-state-dot state-cooldown"></i>冷却中</span>
          <span><i class="device-chat-state-dot state-matching"></i>匹配中</span>
          <span><i class="device-chat-state-dot state-waiting"></i>等待中</span>
          <span class="device-chat-state-tip">圆点表示互聊状态，标签颜色为 WS 状态</span>
        </div>
        <div
          style="margin-top:12px; display:flex;flex-direction:column;gap:8px; padding:10px; background:#f5f7fa; border-radius:4px; max-height:200px; overflow-y:auto;">
          <div v-for="group in displayGroupedAccounts" :key="group.groupName">
            <!-- 分组标题 -->
            <div
              style="font-size:12px; color:#409eff; font-weight:bold; margin-bottom:6px; border-bottom:1px dashed #dcdfe6; padding-bottom:2px;">
              📁 {{ group.groupName }} ({{ group.accounts.length }}个)
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              <el-tag v-for="acc in group.accounts" :key="acc" :type="chatMode === 'device_task' ? getAccountStatus(acc).type : getAccountStatusType(acc)" size="small"
                style="margin:2px;">
                <span v-if="getDeviceAccountState(acc)" class="device-chat-state-dot" :class="`state-${getDeviceAccountState(acc)}`" :title="getDeviceAccountStateLabel(acc)"></span>{{ acc }}
                <span style="margin-left:4px;font-size:10px;color:#999;">
                  {{ chatMode === 'device_task' ? getAccountStatus(acc).label : getAccountStatusShort(acc) }}

                  <!-- 1. 账号全局总次数（灰色） -->
                  <span v-if="chatMode === 'device_task'" :title="'配对额度第' + (accountQuotaDays[acc] ?? 1) + '天，按首次匹配起算；不再参与互聊匹配后天数停止计算'"> 第{{ accountQuotaDays[acc] ?? 1 }}天 · 历史 {{ accountPairs[acc] ?? 0 }} · 本任务搭档 {{ accountUniquePairs[acc] ?? 0 }}</span>
                  <span v-else-if="accountPairs[acc] !== undefined"> {{ accountPairs[acc] }}</span>

                  <!-- 2. 任务内配了几个不同的人（蓝色） -->
                  <span v-if="chatMode !== 'device_task' && accountUniquePairs[acc] !== undefined" style="color:#409eff;margin-left:2px;">
                    ({{ accountUniquePairs[acc] }})
                  </span>

                  <!-- ✅ 3. 新增：任务内总互动次数（绿色） -->
                  <span v-if="chatMode !== 'device_task' && accountTaskTotalPairs[acc] !== undefined" style="color:#67c23a;margin-left:4px;">
                    [{{ accountTaskTotalPairs[acc] }}次]
                  </span>

                  <!-- 先发统计保留 -->
                  <span v-if="detailTask.firstSenderStats && detailTask.firstSenderStats[acc]"
                    style="color:#e6a23c;margin-left:4px;">
                    [先{{ detailTask.firstSenderStats[acc].self }} 后{{ detailTask.firstSenderStats[acc].peer }}]
                  </span>
                </span>
              </el-tag>
            </div>
          </div>
        </div>

        <!-- 参数和统计 -->
        <el-descriptions :column="4" border size="small" style="margin-top:12px;">
          <el-descriptions-item v-if="chatMode === 'web'" label="发起概率">{{ detailTask.initiateRate }}%</el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'web'" label="回复概率">{{ detailTask.replyRate }}%</el-descriptions-item>
          <el-descriptions-item v-if="chatMode !== 'device'" label="消息间隔">{{ detailTask.minDelay }}~{{ detailTask.maxDelay }}s</el-descriptions-item>
          <el-descriptions-item v-if="chatMode !== 'device'" label="轮数">{{ detailTask.minRounds }}~{{ detailTask.maxRounds }}</el-descriptions-item>
          <el-descriptions-item :label="chatMode === 'device_task' ? '单账号匹配间隔' : '全局配对间隔'">{{ detailTask.pairIntervalMin || 30 }}~{{ detailTask.pairIntervalMax || 45 }}分钟</el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'device'" label="全局对话轮数">{{ detailTask.minRounds }}~{{ detailTask.maxRounds }}</el-descriptions-item>
          <el-descriptions-item v-if="!isUnstartedDeviceChat" label="总配对数">{{ detailTask.totalPairs || 0 }}</el-descriptions-item>
          <el-descriptions-item v-if="!isUnstartedDeviceChat" label="总消息">{{ detailTask.totalMessages || 0 }}</el-descriptions-item>
          <el-descriptions-item v-if="!isUnstartedDeviceChat" label="活跃会话">{{ detailTask.activeSessions || 0 }}</el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'device_task'" label="配对额度">
            <el-button type="primary" link @click="openDeviceQuotaEditor">查看或修改配对额度</el-button>
          </el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'web'" label="会话上限">
            <span>{{ detailTask.maxPairsPerAccount > 0 ? detailTask.maxPairsPerAccount : '不限' }}</span>
            <el-button size="small" type="primary" link style="margin-left:8px;"
              @click="openEditMaxPairs">修改</el-button>
          </el-descriptions-item>
          <el-descriptions-item v-if="chatMode === 'web'" label="单对重复上限">
            <span>{{ detailTask.maxRepeatPairs > 0 ? detailTask.maxRepeatPairs + ' 次' : '不限' }}</span>
            <el-button size="small" type="primary" link style="margin-left:8px;"
              @click="openEditMaxRepeat">修改</el-button>
          </el-descriptions-item>
          <el-descriptions-item label="全局最大并发">
            <span>{{ detailTask.maxConcurrent || 2 }}</span>
            <el-button size="small" type="primary" link style="margin-left:8px;"
              @click="openEditMaxConcurrent">修改</el-button>
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ formatTime(detailTask.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="启动时间">{{ formatTime(detailTask.startedAt) }}</el-descriptions-item>
          <el-descriptions-item label="完成时间" v-if="detailTask.completedAt">{{ formatTime(detailTask.completedAt)
          }}</el-descriptions-item>
          <el-descriptions-item label="完成时间" v-else>-</el-descriptions-item>
          <el-descriptions-item label="停止原因" v-if="detailTask.stopReason" :span="4">
            <span style="color:#f56c6c;">{{ detailTask.stopReason }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="错误信息" v-if="detailTask.lastError" :span="4">
            <span style="color:#f56c6c;">{{ detailTask.lastError }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <!-- ========================================== -->
        <template v-if="!isUnstartedDeviceChat">
        <!-- 配对记录查询 -->
        <!-- ========================================== -->
        <div style="margin-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="font-weight:bold;font-size:13px;">配对记录查询</span>
            <span v-if="chatMode === 'device_task'" style="font-size:12px;color:#909399;">
              今日配对失败 <strong style="color:#f56c6c;">{{ totalPairFailures }}</strong> 次
            </span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap;">
            <el-input v-model="pairSearchAccount" placeholder="输入号码，如 8615316816550" clearable size="small"
              style="width:220px;" @keyup.enter="searchPairRecord" />
            <el-button size="small" type="primary" @click="searchPairRecord">查询</el-button>
            <el-button size="small" @click="clearPairSearch">清除</el-button>
          </div>

          <!-- 查询结果 -->
          <div v-if="pairSearchResult" style="padding:8px 12px;background:#f5f7fa;border-radius:4px;">
            <div style="font-size:13px;margin-bottom:6px;">
              <!-- 这里也加上 ✅ -->
              <strong>{{ formatAccount(pairSearchResult.account) }}</strong>
              共配过
              <el-tag size="small" type="primary">{{ pairSearchResult.pairedWith.length }}</el-tag>
              个账号
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              <el-tag v-for="item in pairSearchResult.pairedWith" :key="item.account" size="small"
                :type="getPairTagType(item.account)" effect="plain" style="margin:2px;">

                {{ formatAccount(item.account) }}

                <!-- 只有红色（被移除或封禁）时才显示提示字眼 -->
                <span v-if="getPairTagType(item.account) === 'danger'"
                  style="font-size:10px; margin-left:4px; font-weight:normal;">
                  ({{ (detailTask.accounts || []).includes(item.account) ? '已封禁' : '已移出' }})
                </span>

                <span v-if="item.count > 0" style="margin-left:4px;font-weight:bold;">×{{ item.count }}</span>
                <span v-if="item.dailySessions || item.dailyFailures" style="margin-left:6px;font-size:10px;font-weight:normal;color:#909399;">
                  <template v-if="item.dailySessions">今日{{ item.dailySessions }}次</template>
                  <span v-if="item.dailyFailures" style="margin-left:4px;color:#f56c6c;">失败{{ item.dailyFailures }}</span>
                </span>
              </el-tag>
            </div>
          </div>

          <!-- 查不到 -->
          <div v-else-if="pairSearchDone" style="color:#999;font-size:13px;padding:4px 0;">
            {{ pairSearchMissMessage || '该号码在任务里没有配对记录' }}
          </div>
        </div>

        <!-- 活跃会话 -->
        <div style="margin-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="font-weight:bold;font-size:13px;">活跃会话 ({{ activeSessions.length }})</span>
          </div>
          <div v-if="activeSessions.length > 0"
            style="display:flex;flex-wrap:wrap;gap:4px;padding:6px;background:#f5f7fa;border-radius:4px;">
            <el-tag v-for="session in displaySessions" :key="session.id" type="info" effect="plain" size="small"
              style="margin:2px;">
              <span style="color: #409eff; font-weight: bold;">{{ formatAccount(session.accountA) }}</span>
              <span style="color:#909399;">↔</span>
              <span style="color: #67c23a; font-weight: bold;">{{ formatAccount(session.accountB) }}</span>
              <span style="margin-left:4px;font-size:11px;color:#999;">
                {{ getCurrentRound(session) }}/{{ session.maxRounds }}轮
              </span>
            </el-tag>
          </div>
          <div v-else
            style="color:#999;text-align:center;padding:8px;background:#f5f7fa;border-radius:4px;font-size:13px;">
            暂无活跃会话
          </div>
          <el-button v-if="activeSessions.length > 10" size="small" type="primary" plain
            @click="showAllSessions = !showAllSessions" style="margin-top:4px;">
            {{ showAllSessions ? '收起' : `查看全部 (${activeSessions.length}个)` }}
          </el-button>
        </div>
        <div
          style="margin-top:12px; display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <span style="font-weight:bold; font-size:13px;">对话记录</span>
          <div style="display:flex; align-items:center; gap:8px;">
            <el-radio-group v-if="chatMode === 'device_task'" v-model="sessionStatusFilter" size="small" @change="handleSessionStatusChange">
              <el-radio-button value="">全部</el-radio-button>
              <el-radio-button value="active">进行中</el-radio-button>
              <el-radio-button value="completed">完成</el-radio-button>
              <el-radio-button value="failed">失败</el-radio-button>
            </el-radio-group>

            <!-- ✅ 加在这里：手动刷新按钮 -->
            <el-button size="small" type="primary" plain @click="manualRefreshList" :loading="listRefreshing">
              <el-icon>
                <Refresh />
              </el-icon> 刷新列表
            </el-button>
          </div>
        </div>
        <!-- ✅ 对话记录（左右分栏版） -->
        <div
          style="margin-top:12px; display:flex; height:550px; border:1px solid #ebeef5; background:#fff; border-radius: 4px;">

          <div
            style="width: 420px; border-right: 1px solid #ebeef5; background: #fff; display: flex; flex-direction: column;">

            <!-- ✅ 新增：搜索框 -->
            <div style="padding: 10px; border-bottom: 1px solid #ebeef5; background: #fff;">
              <el-input v-model="searchChatAccount" placeholder="按号码筛选" clearable size="small"
                @keyup.enter="handleSearchChat" @clear="handleSearchChat">
                <template #append>
                  <el-button @click="handleSearchChat">
                    <el-icon>
                      <Search />
                    </el-icon>
                  </el-button>
                </template>
              </el-input>
            </div>
            <div style="padding: 0 10px 10px; display: flex; gap: 6px; background: #fff;">
              <el-select v-model="sessionSortField" placeholder="排序字段" clearable size="small" style="flex: 1" @change="applySessionSort">
                <el-option label="创建时间" value="createdAt" />
                <el-option label="最后活跃" value="lastTime" />
                <el-option label="消息数" value="chatCount" />
                <el-option label="轮数" value="rounds" />
                <el-option label="状态" value="status" />
                <el-option label="账号A" value="accountA" />
                <el-option label="账号B" value="accountB" />
              </el-select>
              <el-select v-model="sessionSortOrder" :disabled="!sessionSortField" size="small" style="width: 76px" @change="applySessionSort">
                <el-option label="降序" value="desc" />
                <el-option label="升序" value="asc" />
              </el-select>
            </div>

            <!-- 列表区（占满剩余空间并滚动） -->
            <div style="flex: 1; overflow-y: auto; background: #fafafa;">
              <div v-for="item in chatSessionList" :key="item.session.id" @click="selectChatSession(item.session)"
                :style="{ padding: '12px', cursor: 'pointer', borderBottom: '1px solid #ebeef5', background: currentChatSessionId === item.session.id ? '#e6f2ff' : '' }">

                <!-- 账号对 -->
                <div
                  style="display: flex; justify-content: space-between; align-items: center; font-weight: bold; font-size: 13px; margin-bottom: 6px;">
                  <span style="flex: 1; margin-right: 8px; word-break: break-all; line-height: 1.4;">
                    <span class="chat-session-account">
                      <span style="color: #409eff; font-weight: 600;">{{ formatAccount(item.session.accountA) }}</span>
                      <el-tag v-if="chatMode === 'device_task'" size="small" effect="plain"
                        :type="getAccountStatus(item.session.accountA).type" class="chat-session-ws-tag"
                        :title="`WS 状态：${getAccountStatus(item.session.accountA).label}`">
                        {{ getAccountStatus(item.session.accountA).label }}
                      </el-tag>
                    </span>
                    <span style="color:#909399; font-weight: normal; margin: 0 4px;">↔</span>
                    <span class="chat-session-account">
                      <span style="color: #67c23a; font-weight: 600;">{{ formatAccount(item.session.accountB) }}</span>
                      <el-tag v-if="chatMode === 'device_task'" size="small" effect="plain"
                        :type="getAccountStatus(item.session.accountB).type" class="chat-session-ws-tag"
                        :title="`WS 状态：${getAccountStatus(item.session.accountB).label}`">
                        {{ getAccountStatus(item.session.accountB).label }}
                      </el-tag>
                    </span>
                    <span v-if="chatMode === 'device_task'" class="chat-session-count">
                      {{ item.session_count ?? item.session.relatedSessionIds?.length ?? 1 }} 次会话
                    </span>
                  </span>
                  <el-tag size="small" style="flex-shrink: 0;" :type="item.session.status === 'active' ? 'warning' :
                    (item.session.status === 'failed' ? 'danger' :
                      (item.session.status === 'ended' ? 'info' : 'success'))
                    ">
                    {{
                      item.session.status === 'active' ? '进行中' :
                        (item.session.status === 'failed' ? '失败' :
                          (item.session.status === 'ended' ? '中断' : '完成'))
                    }}
                  </el-tag>
                </div>

                <!-- 最后活跃时间 / 未完成原因 -->
                <div style="font-size: 12px; color: #999; display: flex; justify-content: space-between; gap: 8px;">
                  <span v-if="sessionHasVisibleReason(item.session)"
                    :style="{ color: item.session.status === 'completed' ? '#e6a23c' : '#f56c6c', fontWeight: 'bold', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }"
                    :title="item.session.endReason">
                    {{ sessionReasonLabel(item.session) }}: {{ item.session.endReason || '未知异常' }}
                  </span>
                  <span v-else style="flex-shrink: 0;">最后活跃时间:</span>

                  <span v-if="sessionHasVisibleReason(item.session)"
                    style="flex-shrink: 0;" :title="item.session.lastTime ? formatTime(item.session.lastTime) : ''">
                    最后活跃时间: {{ item.session.lastTime ? formatTime(item.session.lastTime).slice(5, 16) : '暂无记录' }}
                  </span>
                  <span v-else style="flex-shrink: 0;" :title="item.session.lastTime ? formatTime(item.session.lastTime) : ''">
                    {{ item.session.lastTime ? formatTime(item.session.lastTime).slice(5, 16) : '暂无记录' }}
                  </span>
                </div>
                <div v-if="item.session.status === 'active' && item.session.preparation"
                  class="chat-session-prep-row">
                  <el-tag size="small" effect="plain"
                    :type="preparationTagType(item.session.preparation.stage)">
                    {{ item.session.preparation.label }}
                  </el-tag>
                  <span class="chat-session-prep-detail" :title="item.session.preparation.detail">
                    {{ item.session.preparation.detail }}
                  </span>
                </div>
              </div>
              <div v-if="chatSessionList.length === 0" style="text-align:center; padding:20px; color:#999;">暂无会话记录</div>
            </div>

            <!-- ✅ 底部：分页（固定在最下面） -->
            <div
              style="height: 45px; border-top: 1px solid #ebeef5; background: #fff; display: flex; justify-content: center; align-items: center;">
              <el-pagination v-model:current-page="sessionListPage" v-model:page-size="sessionListPageSize"
                :page-sizes="[10, 20, 50]" :total="sessionListTotal" layout="total, sizes, prev, pager, next"
                size="small" background @size-change="handleChatSessionPageChange" @current-change="handleChatSessionPageChange" />
            </div>
          </div>
          <!-- ============ 右侧：微信风气泡 ============ -->
          <div style="flex:1; min-width:0; display:flex; flex-direction:column; background:#efeae2;">

            <!-- 顶部工具栏 -->
            <div
              style="padding:10px; background:#fff; border-bottom:1px solid #ebeef5; display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:bold; font-size:13px;">
                <template v-if="currentChatSessionInfo">
                  <span class="chat-header-account" style="color: #409eff;">
                    <span>{{ formatAccount(currentChatSessionInfo.accountA) }}</span>
                    <el-button v-if="chatMode === 'device_task'" link type="primary" size="small"
                      :disabled="!canOpenChatScreen(currentChatSessionInfo.accountA)"
                      :title="chatScreenButtonTitle(currentChatSessionInfo.accountA)"
                      @click="openChatScreen(currentChatSessionInfo.accountA)">查看手机画面</el-button>
                  </span>
                  <span style="color:#909399; font-weight: normal; margin: 0 6px;">↔</span>
                  <span class="chat-header-account" style="color: #67c23a;">
                    <span>{{ formatAccount(currentChatSessionInfo.accountB) }}</span>
                    <el-button v-if="chatMode === 'device_task'" link type="primary" size="small"
                      :disabled="!canOpenChatScreen(currentChatSessionInfo.accountB)"
                      :title="chatScreenButtonTitle(currentChatSessionInfo.accountB)"
                      @click="openChatScreen(currentChatSessionInfo.accountB)">查看手机画面</el-button>
                  </span>
                </template>
                <span v-else>请选择左侧会话</span>
              </span>
              <div style="display:flex; align-items:center; gap:8px;">
                <el-select v-if="chatMode !== 'device_task'" v-model="messageFilterStatus" placeholder="全部状态" clearable size="small" style="width:100px"
                  @change="onMessageFilterChange">
                  <el-option label="全部" value="" />
                  <el-option label="已发送" value="sent" />
                  <el-option label="已送达" value="delivered" />
                  <el-option label="已读" value="read" />
                  <el-option label="失败" value="failed" />
                </el-select>
                <el-select v-model="messageSortField" placeholder="排序字段" clearable size="small" style="width:104px" @change="applyMessageSort">
                  <el-option label="发送时间" value="sentAt" />
                  <el-option label="创建时间" value="createdAt" />
                  <el-option label="状态" value="status" />
                  <el-option label="发送方" value="fromAccount" />
                  <el-option label="接收方" value="toAccount" />
                </el-select>
                <el-select v-model="messageSortOrder" :disabled="!messageSortField" size="small" style="width:76px" @change="applyMessageSort">
                  <el-option label="降序" value="desc" />
                  <el-option label="升序" value="asc" />
                </el-select>
                <span style="color:#999;font-size:12px;">共 {{ messageTotal }} 条</span>
              </div>
            </div>

            <!-- 真机互聊发送前实时准备流程 -->
            <div v-if="chatMode === 'device_task' && currentChatSessionInfo?.preparation"
              class="device-chat-prep-card">
              <div class="device-chat-prep-head">
                <div class="device-chat-prep-head-left">
                  <span class="device-chat-prep-title">发送前流程</span>
                  <el-tag size="small" effect="plain"
                    :type="preparationTagType(currentChatSessionInfo.preparation.stage)">
                    {{ currentChatSessionInfo.preparation.label }}
                  </el-tag>
                </div>
                <span class="device-chat-prep-updated">
                  更新于 {{ formatPreparationTime(currentChatSessionInfo.preparation.updatedAt) }}
                </span>
              </div>
              <div class="device-chat-prep-detail">{{ currentChatSessionInfo.preparation.detail }}</div>
              <div class="device-chat-prep-flow">
                <template v-for="(step, index) in currentChatSessionInfo.preparation.steps" :key="step.key">
                  <div class="device-chat-prep-step" :class="`is-${step.status}`">
                    <i>{{ preparationStepIcon(step.status) }}</i>
                    <div>
                      <strong>{{ step.label }}</strong>
                      <span v-if="step.detail">{{ step.detail }}</span>
                    </div>
                  </div>
                  <div v-if="index < currentChatSessionInfo.preparation.steps.length - 1"
                    class="device-chat-prep-line"></div>
                </template>
              </div>
              <div class="device-chat-prep-accounts">
                <div v-for="account in currentChatSessionInfo.preparation.accounts" :key="account.role"
                  class="device-chat-prep-account">
                  <span class="device-chat-prep-role">{{ account.role }}</span>
                  <span class="device-chat-prep-account-number">{{ formatAccount(account.account) }}</span>
                  <el-tag size="small" effect="plain" :type="account.online ? 'success' : 'info'">
                    {{ account.online ? '在线' : '离线' }}
                  </el-tag>
                  <el-tag v-if="account.wsStatus" size="small" effect="plain"
                    :type="getAccountStatus(account.account).type">
                    WS {{ getAccountStatus(account.account).label }}
                  </el-tag>
                  <span class="device-chat-prep-contacts" :class="`is-${account.contactsStatus}`">
                    通讯录：{{ account.contactsDetail || account.contactsStatus }}
                  </span>
                  <span v-if="account.contactsError" class="device-chat-prep-error">
                    {{ account.contactsError }}
                  </span>
                  <span v-if="account.retryAt" class="device-chat-prep-retry">
                    重试：{{ formatPreparationTime(account.retryAt) }}
                  </span>
                </div>
              </div>
              <div class="device-chat-prep-deadlines">
                <span>首条确认截止：{{ formatPreparationTime(currentChatSessionInfo.preparation.firstReceiptDeadline) }}</span>
                <span>匹配截止：{{ formatPreparationTime(currentChatSessionInfo.preparation.matchDeadline) }}</span>
              </div>
            </div>

            <!-- 消息气泡列表 -->
            <div class="message-list daily-whatsapp-chat detail-whatsapp-chat" ref="messageListRef" style="flex:1; min-width:0; min-height:0; overflow-y:auto; overflow-x:hidden;"
              v-loading="messageLoading">
              <div v-if="detailMessages.length === 0"
                style="text-align:center; color:#999; padding:20px; font-size:13px;">
                {{ currentChatSessionId ? '该会话暂无消息' : '请点击左侧会话查看记录' }}
              </div>

              <div v-for="msg in detailMessages" :key="msg.id" class="detail-message-row">

                <div v-if="msg.isSimulated" class="detail-simulated-message">
                  -- {{ msg.fromAccount }} 发送了模拟消息 --
                </div>

                <div v-else class="daily-chat-message detail-message" :class="(currentChatSessionInfo && msg.fromAccount === currentChatSessionInfo.accountA) ? 'is-outgoing' : 'is-incoming'">
                  <div class="daily-chat-bubble detail-chat-bubble" :class="(currentChatSessionInfo && msg.fromAccount === currentChatSessionInfo.accountA) ? 'is-outgoing' : 'is-incoming'">
                    <div class="detail-chat-sender">
                      <span>{{ (currentChatSessionInfo && msg.fromAccount === currentChatSessionInfo.accountA) ? 'A' : 'B' }}</span>
                      <span>{{ msg.fromAccount }}</span>
                      <span v-if="msg.round" class="detail-chat-round">第{{ msg.round }}轮 · {{ msg.roundIndex }}句</span>
                    </div>
                    <div class="daily-chat-text">{{ msg.content }}</div>
                    <div class="detail-bubble-meta">
                      <span>{{ formatTime(msg.sentAt || msg.createdAt) }}</span>
                      <span class="daily-chat-status" :class="`status-${msg.status}`">
                        {{ getMessageStatusIcon(msg.status) }}
                      </span>
                    </div>
                  </div>
                  <div v-if="msg.status === 'failed'" class="detail-message-error">
                    <span>发送失败</span>：{{ msg.errorMsg || msg.errorMessage || '未知失败原因' }}
                  </div>
                </div>
              </div>
            </div>

            <!-- 底部：分页 -->
            <div
              style="padding:10px; background:#fff; border-top:1px solid #ebeef5; display:flex; justify-content:flex-end;">
              <el-pagination v-model:current-page="messagePage" v-model:page-size="messagePageSize"
                :page-sizes="[20, 50, 100]" :total="messageTotal" layout="total, prev, pager, next" size="small"
                @size-change="handleMessagePageChange" @current-change="handleMessagePageChange" />
            </div>
          </div>
        </div>
        </template>
      </div>
    </el-dialog>
    <el-dialog v-model="showDeviceContainerEditor" title="编辑任务容器" width="560px" append-to-body>
      <el-select v-model="editedDeviceContainers" multiple filterable placeholder="请选择至少一个容器" style="width: 100%">
        <el-option v-for="number in deviceContainerOptions" :key="number" :value="number" :label="containerOptionLabel(number)" />
      </el-select>
      <el-alert v-if="editOccupiedContainers.length" class="container-occupancy-alert" type="warning" :closable="false" show-icon
        :title="`以下容器当前被占用：${occupiedContainersText(editOccupiedContainers)}。恢复任务前需等待容器释放。`" />
      <p>请先暂停任务再修改容器，保存后恢复任务时生效。因移除容器而退出任务的账号，其活跃匹配会结束。</p>
      <template #footer>
        <el-button @click="showDeviceContainerEditor = false">取消</el-button>
        <el-button type="primary" :disabled="editedDeviceContainers.length === 0" :loading="savingDeviceContainers" @click="saveDeviceContainers">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="showDeviceQuotaEditor" title="配对额度" width="min(900px, calc(100vw - 24px))" append-to-body>
      <el-form label-width="145px">
        <el-form-item label="单配对每周单日上限">
          <DeviceChatWeeklyLimitTable v-model="editedWeeklyPairRepeatLimits" />
        </el-form-item>
      </el-form>
      <DeviceChatQuotaTable v-model="editedDeviceQuotaSchedule" />
      <template #footer>
        <el-button @click="showDeviceQuotaEditor = false">取消</el-button>
        <el-button type="primary" :loading="savingDeviceQuotaSchedule" @click="saveDeviceQuotaSchedule">保存</el-button>
      </template>
    </el-dialog>
    <!-- 修改单对重复上限弹窗 -->
    <el-dialog v-model="showEditMaxRepeatDialog" :title="chatMode === 'device_task' ? '修改单配对重复上限' : '修改单对重复上限'" width="400px">
      <el-form label-width="130px">
        <el-form-item :label="chatMode === 'device_task' ? '单配对重复上限' : '单对重复上限'">
          <el-input-number v-model="editMaxRepeatValue" :min="0" :max="9999" style="width:100%" />
          <div style="font-size:12px;color:#999;margin-top:4px;">
            0 表示不限制；同一对账号最多重复配对几次（防止一直刷老号）
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showEditMaxRepeatDialog = false">取消</el-button>
        <el-button type="primary" @click="handleUpdateMaxRepeat" :loading="updatingMaxRepeat">确定</el-button>
      </template>
    </el-dialog>
    <!-- ========================================== -->
    <!-- 修改会话上限对话框 -->
    <!-- ========================================== -->
    <el-dialog v-model="showEditMaxPairsDialog" :title="chatMode === 'device_task' ? '修改单账号搭档上限' : '修改会话上限'" width="400px">
      <el-form label-width="120px">
        <el-form-item :label="chatMode === 'device_task' ? '单账号搭档上限' : '会话上限'">
          <el-input-number v-model="editMaxPairsValue" :min="0" :max="9999" style="width:100%" />
          <div style="font-size:12px;color:#999;margin-top:4px;">
            0 表示不限制；已配对的账号不受影响，只影响新配对
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showEditMaxPairsDialog = false">取消</el-button>
        <el-button type="primary" @click="handleUpdateMaxPairs" :loading="updatingMaxPairs">确定</el-button>
      </template>
    </el-dialog>

    <!-- ========================================== -->
    <!-- 修改最大并发对话框 -->
    <!-- ========================================== -->
    <el-dialog v-model="showEditMaxConcurrentDialog" title="修改最大并发" width="400px">
      <el-form label-width="120px">
        <el-form-item label="最大并发">
          <el-input-number v-model="editMaxConcurrentValue" :min="1" :max="999" style="width:100%" />
          <div style="font-size:12px;color:#999;margin-top:4px;">
            同时进行的会话数上限；调小后已进行的会话不受影响
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showEditMaxConcurrentDialog = false">取消</el-button>
        <el-button type="primary" @click="handleUpdateMaxConcurrent" :loading="updatingMaxConcurrent">确定</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="messagePoolVisible" :title="`${languageLabel(messagePoolLanguage)}日常聊天文案（1000对）`" width="900px">
      <el-table :data="messagePoolRows" v-loading="messagePoolLoading" height="560" border>
        <el-table-column prop="index" label="#" min-width="70" align="center" />
        <el-table-column prop="send" label="发送文案" min-width="330" show-overflow-tooltip />
        <el-table-column prop="reply" label="回复文案" min-width="330" show-overflow-tooltip />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { watch, ref, reactive, onMounted, onBeforeUnmount, computed, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search, Timer } from '@element-plus/icons-vue'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import DeviceChatQuotaTable from '@/components/DeviceChatQuotaTable.vue'
import DeviceChatWeeklyLimitTable from '@/components/DeviceChatWeeklyLimitTable.vue'
import { containerOccupancyLabel, occupiedContainersText } from '@/utils/containerOccupancy'
import { getErrorMessage } from '@/utils/errors'
import { moveScreenWindowToOtherDisplay, requestScreenDetails } from '@/utils/screenWindow'
import dayjs from 'dayjs'
import { useRoute, useRouter } from 'vue-router'
const route = useRoute()
const router = useRouter()
const chatMode = computed(() => route.meta?.chatMode || 'web')
const showDeviceContainerEditor = ref(false)
const editedDeviceContainers = ref([])
const editingDeviceContainerTaskId = ref('')
const savingDeviceContainers = ref(false)
const containerByNumber = number => containers.value.find(item => item.containerNumber === number)
const containerOptionLabel = number => {
  const container = containerByNumber(number)
  return container ? `${number}（${containerOccupancyLabel(container)}）` : number
}
const deviceContainerOptions = computed(() => [...new Set([
  ...(detailTask.value?.containers || []),
  ...containers.value.map(item => item.containerNumber)
])])
const editOccupiedContainers = computed(() => editedDeviceContainers.value
  .map(containerByNumber)
  .filter(item => item?.occupant))
const openDeviceContainerEditor = async () => {
  const task = detailTask.value
  if (!task) return
  editingDeviceContainerTaskId.value = task.id
  editedDeviceContainers.value = [...(task.containers || [])]
  showDeviceContainerEditor.value = true
  await fetchContainers()
}
const saveDeviceContainers = async () => {
  const id = editingDeviceContainerTaskId.value
  if (!id || !editedDeviceContainers.value.length) return
  savingDeviceContainers.value = true
  try {
    const res = await api.put(`/chat/tasks/${id}/containers`, { containers: editedDeviceContainers.value })
    if (res.code === 0) {
      if (detailTask.value?.id === id) detailTask.value.containers = res.data
      showDeviceContainerEditor.value = false
      ElMessage.success('任务容器已保存')
      fetchTasks()
    }
  } catch (error) {
    ElMessage.error(error.message || '保存任务容器失败')
  } finally {
    savingDeviceContainers.value = false
  }
}
const makeDeviceQuotaSchedule = task => Array.from({ length: 30 }, (_, index) => {
  const day = index + 1
  const existing = task?.quotaSchedule?.[index]
  return {
    day,
    maxPairsPerAccount: existing?.maxPairsPerAccount ?? task?.maxPairsPerAccount ?? Math.ceil(day / 2)
  }
})
const WEEKLY_PAIR_REPEAT_WEEKS = 4
const DEFAULT_WEEKLY_PAIR_REPEAT_LIMITS = [3, 2, 1, 1]
const validWeeklyPairRepeatLimits = limits => Array.isArray(limits) &&
  limits.length === WEEKLY_PAIR_REPEAT_WEEKS &&
  limits.every(limit => Number.isInteger(limit) && limit >= 0 && limit <= 9999)
const makeWeeklyPairRepeatLimits = task => {
  const existing = task?.weeklyPairRepeatLimits
  if (validWeeklyPairRepeatLimits(existing)) return [...existing]
  return [...DEFAULT_WEEKLY_PAIR_REPEAT_LIMITS]
}
const deviceQuotaSchedule = ref(makeDeviceQuotaSchedule())
const weeklyPairRepeatLimits = ref(makeWeeklyPairRepeatLimits())
const editedWeeklyPairRepeatLimits = ref(makeWeeklyPairRepeatLimits())
const editedDeviceQuotaSchedule = ref([])
const showDeviceQuotaEditor = ref(false)
const savingDeviceQuotaSchedule = ref(false)
const openDeviceQuotaEditor = () => {
  editedDeviceQuotaSchedule.value = makeDeviceQuotaSchedule(detailTask.value)
  editedWeeklyPairRepeatLimits.value = makeWeeklyPairRepeatLimits(detailTask.value)
  showDeviceQuotaEditor.value = true
}
const saveDeviceQuotaSchedule = async () => {
  const id = detailTask.value?.id
  if (!id) return
  if (!validWeeklyPairRepeatLimits(editedWeeklyPairRepeatLimits.value)) {
    ElMessage.warning('单配对每周单日上限须填写第1至4周，每项为 0～9999 的整数')
    return
  }
  savingDeviceQuotaSchedule.value = true
  try {
    const repeatLimits = [...editedWeeklyPairRepeatLimits.value]
    const res = await api.put(`/chat/tasks/${id}/quota-schedule`, {
      quotaSchedule: editedDeviceQuotaSchedule.value, weeklyPairRepeatLimits: repeatLimits
    })
    if (res.code === 0) {
      if (detailTask.value?.id === id) {
        detailTask.value.quotaSchedule = res.data
        detailTask.value.weeklyPairRepeatLimits = repeatLimits
        delete detailTask.value.dailyPairRepeatLimit
      }
      showDeviceQuotaEditor.value = false
      ElMessage.success('配对额度已保存')
    }
  } catch (error) {
    ElMessage.error(error.message || '保存配对额度失败')
  } finally {
    savingDeviceQuotaSchedule.value = false
  }
}
const accountTaskTotalPairs = ref({})
const pairDailyStats = ref({})
const searchChatAccount = ref('')
const sessionStatusFilter = ref('')
const refreshAccountTimer = ref(null)

const chatSessionList = ref([])
const currentChatSessionId = ref('')
const currentChatSessionInfo = ref(null)

const sessionListPage = ref(1)
const sessionListPageSize = ref(20)
const sessionListTotal = ref(0)

const messagePage = ref(1)
const messagePageSize = ref(20)

// 刷新状态
const listRefreshing = ref(false)
const handleSearchChat = () => {
  sessionListPage.value = 1
  fetchChatSessions(detailTask.value.id)
}

// 手动刷新列表
const manualRefreshList = async () => {
  if (!detailTask.value) return
  const taskId = detailTask.value.id
  listRefreshing.value = true
  try {
    await fetchChatSessions(taskId, true)
    if (detailTask.value?.id !== taskId || !showDetailDialog.value) return
    const refreshParams = detailRegistrationDay.value ? { registration_day: detailRegistrationDay.value } : {}
    const res = await api.get(`/chat/tasks/${taskId}`, { params: refreshParams })
    if (detailTask.value?.id !== taskId || !showDetailDialog.value) return
    if (res.code === 0) {
      sessions.value = res.data.sessions || []
      detailTask.value = res.data.task
      accountPairs.value = res.data.account_pairs || {}
      accountUniquePairs.value = res.data.account_unique_pairs || {}
      accountTaskTotalPairs.value = res.data.account_task_total_pairs || {}
      pairDailyStats.value = res.data.pair_daily_stats || {}
      accountQuotaDays.value = res.data.account_quota_days || {}
      groupedAccounts.value = res.data.grouped_accounts || []
      deviceAccountStatuses.value = res.data.device_account_statuses || {}
      deviceAccountStates.value = res.data.device_account_states || {}
    } else {
      throw new Error(res.message || '获取任务详情失败')
    }
    const selected = chatSessionList.value.find(session => session.id === currentChatSessionId.value)
    if (selected) currentChatSessionInfo.value = selected
    await fetchChatMessagesOnly(true)
    ElMessage.success('列表已刷新')
  } catch (e) {
    ElMessage.error('刷新失败')
  } finally {
    listRefreshing.value = false
  }
}

const fetchChatSessions = async (taskId, throwOnFailure = false) => {
  try {
    const params = {
      page: sessionListPage.value,
      page_size: sessionListPageSize.value,
      account: searchChatAccount.value,
      ...sessionSortParams()
    }
    if (chatMode.value === 'device' && detailRegistrationDay.value) {
      params.registration_day = detailRegistrationDay.value
    }
    if (chatMode.value === 'device_task' && sessionStatusFilter.value) {
      params.status = sessionStatusFilter.value
    }
    const res = await api.get(`/chat/tasks/${taskId}/sessions`, {
      params
    })
    if (res.code !== 0) throw new Error(res.message || '获取会话列表失败')
    if (detailTask.value?.id === taskId) {
      chatSessionList.value = res.data.data || []
      sessionListTotal.value = res.data.total || 0
    }
  } catch (e) {
    if (throwOnFailure) throw e
    console.error('获取会话列表失败', e)
  }
}

const { sortField: sessionSortField, sortOrder: sessionSortOrder, handleSortChange: handleSessionSortChange, sortParams: sessionSortParams } = useListSort(() => fetchChatSessions(detailTask.value?.id))
const applySessionSort = () => {
  if (sessionSortField.value && !sessionSortOrder.value) sessionSortOrder.value = 'desc'
  sessionListPage.value = 1
  if (detailTask.value) fetchChatSessions(detailTask.value.id)
}

// 点击左侧会话
const selectChatSession = (session) => {
  if (currentChatSessionId.value === session.id) return
  currentChatSessionId.value = session.id
  currentChatSessionInfo.value = session
  detailMessages.value = []
  messagePage.value = 1
  fetchChatMessagesOnly()
}

const removeFilterGroups = ref([])
const accountUniquePairs = ref({})
const devicePartnerPairCount = computed(() =>
  Object.values(accountUniquePairs.value).reduce((total, count) => total + Number(count), 0) / 2
)
const totalPairFailures = computed(() =>
  Object.values(pairDailyStats.value).reduce((total, stat) => total + Number(stat?.failures || 0), 0)
)

// ============ 状态 ============
const tasks = ref([])
const allAccounts = ref([])
const accountGroups = ref([])
const containers = ref([])
const createStep = ref(0)
const editingTaskId = ref('')
const loading = ref(false)
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const filterStatus = ref('')
const creating = ref(false)
const dailyAccountsVisible = ref(false)
const dailyAccountsRow = ref(null)
const dailyAccountsLoading = ref(false)
const dailyChatMessages = ref([])
const dailyChatPairs = ref([])
const dailyEditVisible = ref(false)
const dailySaving = ref(false)
const dailyEditForm = reactive({ taskId: '', day: 0, maxPairsPerAccount: 0, maxRepeatPairs: 0, minDelay: 3, maxDelay: 60 })

const dailyTaskRows = computed(() => {
  const rows = tasks.value.flatMap(task =>
    (Array.isArray(task.dailyConfigs) ? task.dailyConfigs : []).map(daily => ({
    ...task,
    day: daily.day,
    daily,
    accounts: task.registrationDayAccounts?.[daily.day] || task.registrationDayAccounts?.[String(daily.day)] || []
    }))
  )
  if (filterStatus.value === 'enabled') return rows.filter(row => row.daily.enabled)
  if (filterStatus.value === 'disabled') return rows.filter(row => !row.daily.enabled)
  return rows
})

const dailyAccountCount = row => Number(row.registrationDayCounts?.[row.day] ?? row.registrationDayCounts?.[String(row.day)] ?? row.accounts?.length ?? 0)
const dailyParticipantCount = row => Number(row.registrationDayParticipantCounts?.[row.day] ?? row.registrationDayParticipantCounts?.[String(row.day)] ?? 0)
const registrationAgeRows = computed(() => dailyTaskRows.value)
const dailyExecutionHint = row => dailyAccountCount(row) < 2
  ? { text: '符合账号不足 2 个，暂时无法配对', type: 'is-warning' }
  : dailyParticipantCount(row) > 0
    ? { text: '已产生实际互聊记录', type: 'is-success' }
    : row.daily?.enabled ? { text: '已开启，等待可用账号配对', type: 'is-info' } : { text: '任务未开启', type: 'is-info' }

const normalDeviceCountByContainer = computed(() => allAccounts.value.reduce((result, item) => {
  if (item.wsStatus === 'normal' && item.environmentStatus === 'valid' && item.containerNumber) {
    result[item.containerNumber] = (result[item.containerNumber] || 0) + 1
  }
  return result
}, {}))

const containerNormalCount = item => normalDeviceCountByContainer.value[item?.containerNumber] || 0

const showDailyAccounts = async row => {
  dailyAccountsRow.value = row
  dailyChatMessages.value = []
  dailyChatPairs.value = []
  dailyAccountsVisible.value = true
  dailyAccountsLoading.value = true
  try {
    const res = await api.get(`/chat/tasks/${row.id}`, { params: { page: 1, page_size: 1000, registration_day: row.day } })
    if (res.code === 0) {
      const dayAccounts = new Set(row.accounts || [])
      const sessions = (res.data?.sessions || []).filter(session => dayAccounts.has(session.accountA) && dayAccounts.has(session.accountB))
      const sessionIds = new Set(sessions.map(session => session.id))
      const participants = new Set()
      sessions.forEach(session => { participants.add(session.accountA); participants.add(session.accountB) })
      dailyAccountsRow.value = { ...row, accounts: [...participants] }
      // 详情只展示实际参与会话的消息；没有 sessionId 的任务级消息不能混入参与账号详情。
      dailyChatMessages.value = (res.data?.messages || []).filter(message => sessionIds.has(message.sessionId))
      dailyChatPairs.value = sessions
    }
  } catch (error) {
    ElMessage.error(error.message || '获取聊天内容失败')
  } finally {
    dailyAccountsLoading.value = false
  }
}
const isDailyChatOutgoing = message => message.fromAccount === dailyAccountsRow.value?.accounts?.[0]
const getDailyChatStatusIcon = status => ({ failed: '!', sent: '✓', delivered: '✓✓', read: '✓✓', received: '✓✓' }[status] || '✓')
const getDailyChatStatusLabel = status => ({ failed: '发送失败', sent: '发送成功', delivered: '送达成功', read: '已读', received: '已读' }[status] || '发送成功')
const openDailyEdit = row => {
  Object.assign(dailyEditForm, {
    taskId: row.id,
    day: row.day,
    maxPairsPerAccount: row.daily.maxPairsPerAccount || 0,
    maxRepeatPairs: row.daily.maxRepeatPairs || 0,
    minDelay: row.daily.minDelay || 1,
    maxDelay: row.daily.maxDelay || 1,
  })
  dailyEditVisible.value = true
}
const saveDailyConfig = async () => {
  if (dailyEditForm.minDelay > dailyEditForm.maxDelay) {
    ElMessage.warning('最小消息间隔不能大于最大间隔')
    return
  }
  const task = tasks.value.find(item => item.id === dailyEditForm.taskId)
  if (!task || !Array.isArray(task.dailyConfigs)) return
  dailySaving.value = true
  try {
    const dailyConfigs = task.dailyConfigs.map(item => item.day === dailyEditForm.day
      ? { ...item, maxPairsPerAccount: dailyEditForm.maxPairsPerAccount, maxRepeatPairs: dailyEditForm.maxRepeatPairs, minDelay: dailyEditForm.minDelay, maxDelay: dailyEditForm.maxDelay }
      : { ...item })
    const res = await api.put(`/chat/tasks/${task.id}/daily-configs`, {
      dailyConfigs,
      language: task.language,
      minRounds: task.minRounds,
      maxRounds: task.maxRounds,
      maxConcurrent: task.maxConcurrent
    })
    if (res.code === 0) {
      ElMessage.success('每日配置已保存')
      dailyEditVisible.value = false
      await fetchTasks()
    } else ElMessage.error(res.message || '保存失败')
  } catch (error) {
    ElMessage.error('保存失败: ' + (error.message || ''))
  } finally {
    dailySaving.value = false
  }
}
const toggleDailyConfig = async row => {
  const task = tasks.value.find(item => item.id === row.id)
  if (!task || !Array.isArray(task.dailyConfigs)) return
  try {
    const action = row.daily.enabled ? '关闭' : '开启'
    await ElMessageBox.confirm(`确定${action}第 ${row.day} 天的配置吗？`, '提示', { type: row.daily.enabled ? 'warning' : 'info' })
    const dailyConfigs = task.dailyConfigs.map(item => item.day === row.day ? { ...item, enabled: !row.daily.enabled } : { ...item })
    const res = await api.put(`/chat/tasks/${task.id}/daily-configs`, {
      dailyConfigs,
      language: task.language,
      minRounds: task.minRounds,
      maxRounds: task.maxRounds,
      maxConcurrent: task.maxConcurrent
    })
    if (res.code === 0) {
      ElMessage.success(`第 ${row.day} 天已${action}`)
      await fetchTasks()
    } else ElMessage.error(res.message || `${action}失败`)
  } catch (error) {
    if (error !== 'cancel') ElMessage.error(error.message || '操作失败')
  }
}

const showCreateDialog = ref(false)
const showDetailDialog = ref(false)
const isUnstartedDeviceChat = computed(() => chatMode.value === 'device_task' &&
  detailTask.value?.status === 'pending' && !detailTask.value.startedAt)
const detailLoading = ref(false)
const detailTask = ref(null)
const deviceAccountStatuses = ref({})
const deviceAccountStates = ref({})
const screenWindows = new Map()
const chatScreenDevice = account => deviceAccountStatuses.value[account] || null
const canOpenChatScreen = account => {
  const device = chatScreenDevice(account)
  const deviceID = String(device?.deviceId || '')
  return Boolean(deviceID && deviceID !== '000000000000000000000000' &&
    String(device?.deviceStatus || '').trim().toLowerCase() === 'online')
}
const chatScreenButtonTitle = account => {
  const device = chatScreenDevice(account)
  const deviceID = String(device?.deviceId || '')
  if (!deviceID || deviceID === '000000000000000000000000') return '未找到对应设备，无法查看手机画面'
  if (String(device?.deviceStatus || '').trim().toLowerCase() !== 'online') return '设备开机后才能查看手机画面'
  return '查看手机画面'
}
const openChatScreen = account => {
  if (!canOpenChatScreen(account)) return
  const device = chatScreenDevice(account)
  const deviceID = String(device.deviceId)
  const existing = screenWindows.get(deviceID)
  if (existing && !existing.closed) {
    existing.focus()
    return
  }
  screenWindows.delete(deviceID)
  const href = router.resolve({
    name: 'DeviceScreen',
    params: { id: deviceID },
    query: { serial: device.serialNumber || '' }
  }).href
  const features = 'popup=yes,width=600,height=900,resizable=yes,scrollbars=yes,location=no,toolbar=no,menubar=no,status=no'
  const screenDetails = requestScreenDetails()
  const opened = window.open(href, `geekws-screen-${deviceID}`, features)
  if (!opened) {
    ElMessage.warning('浏览器阻止了画面窗口，请允许本站弹出窗口后重试')
    return
  }
  screenWindows.set(deviceID, opened)
  opened.focus()
  moveScreenWindowToOtherDisplay(opened, screenDetails)
}
const deviceAccountSummary = computed(() => Object.values(deviceAccountStatuses.value).reduce((summary, device) => {
  if (device.deviceStatus === 'online') summary.powered++
  if (device.agentOnline) summary.agents++
  if (device.environmentStatus === 'valid') summary.valid++
  return summary
}, { powered: 0, agents: 0, valid: 0 }))
const detailRegistrationDay = ref(null)
const detailRegistrationDayAccounts = ref({})
const sessions = ref([])
const detailMessages = ref([])
const messageLoading = ref(false)
let messageLoadSeq = 0
const messageListRef = ref(null)
const detailTimer = ref(null)
const accountPairs = ref({})
const accountQuotaDays = ref({})
const showAllAccounts = ref(false)
const showAllSessions = ref(false)

const messageFilterStatus = ref('')
const messageFilterAccount = ref('')
const messageTotal = ref(0)
const detailRegistrationCandidates = computed(() => {
  if (!detailTask.value) return []
  if (!detailRegistrationDay.value) return detailTask.value.accounts || []
  return detailRegistrationDayAccounts.value?.[detailRegistrationDay.value]
    || detailRegistrationDayAccounts.value?.[String(detailRegistrationDay.value)]
    || []
})
const detailParticipantAccounts = computed(() => [...new Set(sessions.value.flatMap(session => [session.accountA, session.accountB].filter(Boolean)))])
const detailStatusAccounts = computed(() => chatMode.value === 'device'
  ? (detailTask.value?.accounts || [])
  : (detailTask.value?.accounts || []))
const deviceTaskWSStatusOrder = { unregistered: 1, registering: 2, birthday_select: 3, parental_link: 4, normal: 5, logout: 6, banned: 7, pending_review: 8, in_review: 9, muted: 10, appealing: 11, abnormal: 12, unknown: 13 }
const sortDeviceTaskAccountsByWSStatus = (accounts) => [...accounts].sort((a, b) => {
  const orderA = deviceTaskWSStatusOrder[getAccountStatus(a).status] ?? 99
  const orderB = deviceTaskWSStatusOrder[getAccountStatus(b).status] ?? 99
  if (orderA !== orderB) return orderA - orderB
  return a.localeCompare(b)
})
const displayGroupedAccounts = computed(() => {
  const groups = groupedAccounts.value.length > 0
    ? groupedAccounts.value
    : (detailStatusAccounts.value.length > 0
      ? [{ groupName: chatMode.value === 'device' ? '符合当前注册天数' : '任务账号', accounts: detailStatusAccounts.value }]
      : [])
  if (chatMode.value !== 'device_task') return groups
  return groups.map(group => ({
    ...group,
    accounts: sortDeviceTaskAccountsByWSStatus(group.accounts || [])
  }))
})

// ============ 配对记录查询 ============
const pairSearchAccount = ref('')
const pairSearchResult = ref(null)
const pairSearchDone = ref(false)
const pairSearchMissMessage = ref('')

// ============ 修改会话上限 ============
const showEditMaxPairsDialog = ref(false)
const editMaxPairsValue = ref(0)
const updatingMaxPairs = ref(false)

// ============ 修改最大并发 ============
const showEditMaxConcurrentDialog = ref(false)
const editMaxConcurrentValue = ref(2)
const updatingMaxConcurrent = ref(false)
const messagePoolVisible = ref(false)
const messagePoolLoading = ref(false)
const messagePoolRows = ref([])
const messagePoolLanguage = ref('zh')
const languageLabel = language => ({ zh: '中文', en: 'English', pt: 'Português' }[language] || '中文')
const openMessagePool = async language => {
  messagePoolLanguage.value = language || 'zh'
  messagePoolVisible.value = true
  messagePoolLoading.value = true
  try {
    const res = await api.get('/message-pools', { params: { language: messagePoolLanguage.value, limit: 1000 } })
    messagePoolRows.value = res.data?.data || []
  } catch (e) {
    messagePoolRows.value = []
    ElMessage.error(e.message || '获取日常聊天文案失败')
  } finally {
    messagePoolLoading.value = false
  }
}

const showEditMaxRepeatDialog = ref(false)
const editMaxRepeatValue = ref(0)
const updatingMaxRepeat = ref(false)

const openEditMaxRepeat = () => {
  if (!detailTask.value) return
  editMaxRepeatValue.value = detailTask.value.maxRepeatPairs || 0
  showEditMaxRepeatDialog.value = true
}

const handleUpdateMaxRepeat = async () => {
  if (!detailTask.value) return
  updatingMaxRepeat.value = true
  try {
    const res = await api.put(`/chat/tasks/${detailTask.value.id}/max-repeat`, {
      maxRepeatPairs: editMaxRepeatValue.value
    })
    if (res.code === 0) {
      ElMessage.success('修改成功')
      showEditMaxRepeatDialog.value = false
      detailTask.value.maxRepeatPairs = editMaxRepeatValue.value
    } else {
      ElMessage.error(res.message || '修改失败')
    }
  } catch (error) {
    ElMessage.error('修改失败: ' + (error.message || ''))
  } finally {
    updatingMaxRepeat.value = false
  }
}

// ============ 管理账号 ============
const showManageDialog = ref(false)
const manageTask = ref(null)
const selectedRemove = ref([])
const addAccountsGroup = ref([])
const addAccountsText = ref('')
const managingAccounts = ref(false)

const handleRemoveByGroups = async () => {
  if (!manageTask.value || removeFilterGroups.value.length === 0) return

  try {
    await ElMessageBox.confirm(
      `确定移除分组【${removeFilterGroups.value.join(', ')}】下的账号？`,
      '提示',
      { type: 'warning' }
    )
  } catch (e) {
    return
  }

  managingAccounts.value = true
  try {
    const res = await api.post(`/chat/tasks/${manageTask.value.id}/accounts/remove`, {
      groups: removeFilterGroups.value
    })
    if (res.code === 0) {
      ElMessage.success(`已移除 ${res.data.removed} 个账号`)
      await fetchTasks()
      const detailRes = await api.get(`/chat/tasks/${manageTask.value.id}`)
      if (detailRes.code === 0) {
        manageTask.value = detailRes.data.task
      }
      removeFilterGroups.value = []
      selectedRemove.value = []
    } else {
      ElMessage.error(res.message || '移除失败')
    }
  } catch (e) {
    ElMessage.error('移除失败: ' + (e.message || ''))
  } finally {
    managingAccounts.value = false
  }
}

// 管理账号：按状态排序
const sortedManageAccounts = computed(() => {
  if (!manageTask.value || !manageTask.value.accounts) return []

  const statusOrder = {
    'online': 1, 'normal': 1, 'logging': 2, 'offline': 3, 'unlinked': 4, 'banned': 4, 'unknown': 5
  }

  return [...manageTask.value.accounts].sort((a, b) => {
    const statusA = getAccountStatus(a)
    const statusB = getAccountStatus(b)
    const orderA = statusOrder[statusA.status] || 5
    const orderB = statusOrder[statusB.status] || 5
    if (orderA !== orderB) return orderA - orderB
    return a.localeCompare(b)
  })
})

// ============ 创建表单 ============
const webChatTimingDefaults = { minDelay: 3, maxDelay: 60, minRounds: 4, maxRounds: 6, maxConcurrent: 2, pairIntervalMin: 30, pairIntervalMax: 99 }
const deviceChatTimingDefaults = { minDelay: 30, maxDelay: 60, minRounds: 3, maxRounds: 4, maxConcurrent: 4, pairIntervalMin: 90, pairIntervalMax: 180, firstReceiptMinutes: 2, matchTimeoutMinutes: 15 }
const createForm = reactive({
  name: '',
  accountGroups: [],
  containers: [],
  minRegistrationDays: 0,
  language: 'pt',
  initiateRate: 60,
  ...webChatTimingDefaults,
  replyRate: 80,
  maxPairsPerAccount: 0,
  maxRepeatPairs: 2,
  allowSameCountry: false,
  groupCooldowns: {}, // ✅ 新增
  dailyConfigs: []
})
const createSelectedOccupiedContainers = computed(() => (createForm.containers || [])
  .map(containerByNumber)
  .filter(item => item?.occupant))

const makeDefaultDailyConfigs = () => Array.from({ length: 30 }, (_, index) => ({
  day: index + 1,
  enabled: false,
  maxPairsPerAccount: 0,
  maxRepeatPairs: 2,
  minDelay: 3,
  maxDelay: 60,
  minRounds: 4,
  maxRounds: 6,
  maxConcurrent: 2
}))

// 监听分组选择的变化
watch(() => createForm.accountGroups, (newGroups) => {
  newGroups.forEach(g => {
    // 如果这个分组还没配置，给个默认值 30~45
    if (!createForm.groupCooldowns[g]) {
      createForm.groupCooldowns[g] = { min: 30, max: 45 }
    }
  })
}, { deep: true })

// ============ 计算属性 ============
const simulatedCount = computed(() => detailMessages.value.filter(m => m.isSimulated).length)
const failedCount = computed(() => detailMessages.value.filter(m => m.status === 'failed').length)
const activeSessions = computed(() => sessions.value.filter(s => s.status === 'active'))
const displaySessions = computed(() => activeSessions.value.length > 10 && !showAllSessions.value
  ? activeSessions.value.slice(0, 10)
  : activeSessions.value)

// 按图标统计（互斥）
const onlineCount = computed(() =>
  detailTask.value?.accounts.filter(a => getAccountStatusShort(a) === '🟢').length || 0
)
const normalCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'normal').length)
const offlineCount = computed(() =>
  detailStatusAccounts.value.filter(a => getAccountStatusShort(a) === '⚪').length
)
const bannedCount = computed(() =>
  detailStatusAccounts.value.filter(a => getAccountStatusShort(a) === '🚫').length
)
const pendingReviewCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'pending_review').length)
const inReviewCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'in_review').length)
const mutedCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'muted').length)
const logoutCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'logout').length)
const unregisteredCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'unregistered').length)
const registeringCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'registering').length)
const birthdaySelectCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'birthday_select').length)
const parentalLinkCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'parental_link').length)
const appealingCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'appealing').length)
const abnormalCount = computed(() => detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'abnormal').length)
const cooldownCount = computed(() =>
  detailStatusAccounts.value.filter(a => getAccountStatusShort(a) === '⏳').length
)
const loggingCount = computed(() =>
  detailStatusAccounts.value.filter(a => getAccountStatusShort(a) === '🟡').length
)
const unknownCount = computed(() =>
  detailStatusAccounts.value.filter(a => getAccountStatus(a).status === 'unknown').length
)

// ============ 工具函数 ============
const getLanguageLabel = (lang) => {
  const map = { zh: '中文', en: 'English', pt: 'Português' }
  return map[lang] || lang
}

const getStatusType = (status) => {
  const map = { pending: 'info', running: 'warning', paused: 'warning', completed: 'success', stopped: 'danger', syncing: 'warning' }
  return map[status] || 'info'
}

const getStatusLabel = (status) => {
  const map = { pending: '待执行', running: '执行中', paused: '已暂停', completed: '已完成', stopped: '已停止', syncing: '同步中' }
  return map[status] || status
}

const getMessageStatusType = (status) => {
  const map = { sent: 'info', delivered: 'success', read: 'success', failed: 'danger', received: 'info' }
  return map[status] || 'info'
}

const getMessageStatusIcon = (status) => ({
  failed: '!', sent: chatMode.value === 'device_task' ? '✓✓' : '✓',
  delivered: '✓✓', read: '✓✓', received: '✓✓'
}[status] || '✓')
const getMessageStatusLabel = (status) => {
  const map = { sent: '发送成功', delivered: '送达成功', read: '已读', failed: '发送失败', received: '已读' }
  return map[status] || '发送成功'
}

const formatTime = (time) => {
  if (!time) return '-'
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const sessionHasVisibleReason = (session) => {
  if (!session) return false
  if (session.status === 'failed' || session.status === 'ended') return true
  return session.status === 'completed' && Boolean(session.endReason) && session.endReason !== '达到最大轮数'
}
const sessionReasonLabel = (session) => session?.status === 'completed' ? '未完成原因' : '失败原因'

// ✅ 新增：前端自动拼接号码和分组
const normalizeAccount = value => String(value || '').trim().replace(/[\s+\-()]/g, '')
const formatAccount = (acc) => {
  if (!acc) return ''
  const found = allAccounts.value.find(a => a.account === acc)
  if (found && found.group) {
    return `${acc}(${found.group})`
  }
  return acc
}

// ============ 账号状态函数 ============
const getAccountStatus = (account) => {
  const found = chatMode.value === 'device_task'
    ? deviceAccountStatuses.value[account]
    : allAccounts.value.find(a => a.account === account)
  if (!found) return { status: 'unknown', label: '未知', type: 'info' }
  if (chatMode.value !== 'web') {
    const wsStatus = String(found.wsStatus || '').trim().toLowerCase()
    const wsStatusMap = {
      normal: { status: 'normal', label: '正常', type: 'success' },
      registered: { status: 'normal', label: '正常', type: 'success' },
      正常: { status: 'normal', label: '正常', type: 'success' },
      unregistered: { status: 'unregistered', label: '未注册', type: 'info' },
      registering: { status: 'registering', label: '注册中', type: 'primary' },
      birthday_select: { status: 'birthday_select', label: '选择生日', type: 'primary' },
      parental_link: { status: 'parental_link', label: '家长关联', type: 'primary' },
      banned: { status: 'banned', label: '封禁', type: 'danger' },
      pending_review: { status: 'pending_review', label: '待审核', type: 'danger' },
      in_review: { status: 'in_review', label: '审核中', type: 'danger' },
      待审核: { status: 'pending_review', label: '待审核', type: 'danger' },
      审核中: { status: 'in_review', label: '审核中', type: 'danger' },
      muted: { status: 'muted', label: '禁言', type: 'warning' },
      logout: { status: 'logout', label: '登出', type: 'info' },
      logged_out: { status: 'logout', label: '登出', type: 'info' },
      appealing: { status: 'appealing', label: '申诉中', type: 'warning' },
      abnormal: { status: 'abnormal', label: '异常', type: 'danger' },
      异常: { status: 'abnormal', label: '异常', type: 'danger' }
    }
    return wsStatusMap[wsStatus] || { status: 'unknown', label: '未同步', type: 'info' }
  }
  const statusMap = {
    'online': { status: 'online', label: '在线', type: 'success' },
    'normal': { status: 'online', label: '在线', type: 'success' },
    'logging': { status: 'logging', label: '登录中', type: 'warning' },
    'offline': { status: 'offline', label: '离线', type: 'info' },
    'banned': { status: 'banned', label: '封禁', type: 'danger' },
    'unlinked': { status: 'unlinked', label: '解绑', type: 'info' }
  }
  return statusMap[found.status] || { status: 'unknown', label: '未知', type: 'info' }
}

const preparationTagType = (stage) => ({
  waiting_online: 'info',
  syncing_contacts: 'warning',
  ready_to_send: 'primary',
  waiting_first_receipt: 'warning',
  first_receipt_timeout: 'danger',
  paused: 'info',
  provider_offline: 'danger'
}[stage] || 'info')

const preparationStepIcon = (status) => ({
  done: '✓',
  active: '●',
  failed: '!',
  pending: '○'
}[status] || '•')

const formatPreparationTime = (time) => {
  if (!time) return '-'
  return dayjs(time).format('MM-DD HH:mm:ss')
}

const isAccountCooling = (account) => {
  if (!detailTask.value || !detailTask.value.accountCooldowns) return false
  const cooldownAt = detailTask.value.accountCooldowns[account]
  if (!cooldownAt) return false
  return new Date() < new Date(cooldownAt)
}

const deviceAccountStateLabels = { cooldown: '冷却中', matching: '匹配中', waiting: '等待中' }
const getDeviceAccountState = (account) => {
  if (chatMode.value !== 'device_task') return ''
  return deviceAccountStates.value?.[account] || ''
}
const getDeviceAccountStateLabel = (account) => deviceAccountStateLabels[getDeviceAccountState(account)] || ''

const getAccountStatusType = (account) => {
  const status = getAccountStatus(account)
  if (status.status === 'banned' || status.status === 'pending_review' || status.status === 'in_review') return 'danger'
  if (status.status === 'abnormal') return 'danger'
  if (isAccountCooling(account)) return 'warning'
  if (status.status === 'online' || status.status === 'normal') return 'success'
  if (status.status === 'birthday_select' || status.status === 'parental_link') return 'primary'
  if (status.status === 'muted' || status.status === 'appealing') return 'warning'
  if (status.status === 'logging') return 'warning'
  return 'info'
}

const getAccountStatusShort = (account) => {
  const status = getAccountStatus(account)
  if (status.status === 'banned') return '🚫'
  if (status.status === 'pending_review') return '📝'
  if (status.status === 'in_review') return '🔍'
  if (status.status === 'abnormal') return '⚠️'
  if (isAccountCooling(account)) return '⏳'
  if (status.status === 'online' || status.status === 'normal') return '🟢'
  if (status.status === 'registering') return '🔵'
  if (status.status === 'birthday_select') return '🎂'
  if (status.status === 'parental_link') return '👨‍👩‍👧'
  if (status.status === 'muted') return '🔇'
  if (status.status === 'logout' || status.status === 'unregistered') return '⚪'
  if (status.status === 'logging') return '🟡'
  if (status.status === 'offline') return '⚪'
  return '❓'
}

const getCurrentRound = (session) => {
  if (!session || session.chatCount === undefined || session.chatCount === 0) return 0
  return Math.ceil(session.chatCount / 2)
}

// ============ 配对记录查询 ============
const searchPairRecord = () => {
  pairSearchDone.value = false
  pairSearchResult.value = null
  pairSearchMissMessage.value = ''

  const acc = normalizeAccount(pairSearchAccount.value)
  if (!acc) {
    ElMessage.warning('请输入号码')
    return
  }

  if (!detailTask.value) return

  const pairs = detailTask.value.accountPairs || {}
  const pairCount = detailTask.value.pairCount || {}
  const dailyStats = pairDailyStats.value || {}
  const partnerSet = new Set()
  for (const [account, peers] of Object.entries(pairs)) {
    const normalizedAccount = normalizeAccount(account)
    if (normalizedAccount === acc) {
      for (const peer of peers || []) {
        const normalizedPeer = normalizeAccount(peer)
        if (normalizedPeer) partnerSet.add(normalizedPeer)
      }
    }
    for (const peer of peers || []) {
      if (normalizeAccount(peer) === acc) {
        const normalizedPeer = normalizeAccount(account)
        if (normalizedPeer) partnerSet.add(normalizedPeer)
      }
    }
  }
  for (const key of Object.keys(pairCount)) {
    const [accountA, accountB] = String(key).split('|').map(normalizeAccount)
    if (accountA === acc && accountB) partnerSet.add(accountB)
    if (accountB === acc && accountA) partnerSet.add(accountA)
  }
  for (const key of Object.keys(dailyStats)) {
    const [accountA, accountB] = String(key).split('|').map(normalizeAccount)
    if (accountA === acc && accountB) partnerSet.add(accountB)
    if (accountB === acc && accountA) partnerSet.add(accountA)
  }
  partnerSet.delete(acc)

  if (partnerSet.size > 0) {
    const list = [...partnerSet].map(other => {
      const key = acc < other ? `${acc}|${other}` : `${other}|${acc}`
      const daily = dailyStats[key] || {}
      return {
        account: other,
        count: pairCount[key] || 0,
        dailySessions: Number(daily.sessions || 0),
        dailyFailures: Number(daily.failures || 0)
      }
    })
    list.sort((a, b) => b.count - a.count || b.dailyFailures - a.dailyFailures)

    pairSearchResult.value = {
      account: acc,
      pairedWith: list
    }
  } else {
    pairSearchDone.value = true
    const accountInTask = (detailTask.value.accounts || []).some(account => normalizeAccount(account) === acc)
    pairSearchMissMessage.value = accountInTask ? '该号码在任务里没有配对记录' : '该号码不在当前任务的账号列表里'
  }
}

const clearPairSearch = () => {
  pairSearchAccount.value = ''
  pairSearchResult.value = null
  pairSearchDone.value = false
  pairSearchMissMessage.value = ''
}

// ============ 修改会话上限 ============
const openEditMaxPairs = () => {
  if (!detailTask.value) return
  editMaxPairsValue.value = detailTask.value.maxPairsPerAccount || 0
  showEditMaxPairsDialog.value = true
}

const handleUpdateMaxPairs = async () => {
  if (!detailTask.value) return
  updatingMaxPairs.value = true
  try {
    const res = await api.put(`/chat/tasks/${detailTask.value.id}/max-pairs`, {
      maxPairsPerAccount: editMaxPairsValue.value
    })
    if (res.code === 0) {
      ElMessage.success('修改成功')
      showEditMaxPairsDialog.value = false
      detailTask.value.maxPairsPerAccount = editMaxPairsValue.value
    } else {
      ElMessage.error(res.message || '修改失败')
    }
  } catch (error) {
    ElMessage.error('修改失败: ' + (error.message || ''))
  } finally {
    updatingMaxPairs.value = false
  }
}

// ✅ 修正后的判断逻辑
const getPairTagType = (acc) => {
  // 1. 如果已经被踢出任务，直接标红
  if (!(detailTask.value.accounts || []).includes(acc)) {
    return 'danger'
  }

  // 2. 如果还在任务里，查一下状态
  const statusInfo = getAccountStatus(acc)

  // 明确处于封禁或封禁审核流程，才标红
  if (statusInfo.status === 'banned' || statusInfo.status === 'pending_review' || statusInfo.status === 'in_review') {
    return 'danger'
  }

  // 3. 正常在线、离线、登录中，都显示绿色
  return 'success'
}

// ============ 修改最大并发 ============
const openEditMaxConcurrent = () => {
  if (!detailTask.value) return
  editMaxConcurrentValue.value = detailTask.value.maxConcurrent || 2
  showEditMaxConcurrentDialog.value = true
}

const handleUpdateMaxConcurrent = async () => {
  if (!detailTask.value) return
  updatingMaxConcurrent.value = true
  try {
    const res = await api.put(`/chat/tasks/${detailTask.value.id}/max-concurrent`, {
      maxConcurrent: editMaxConcurrentValue.value
    })
    if (res.code === 0) {
      ElMessage.success('修改成功')
      showEditMaxConcurrentDialog.value = false
      detailTask.value.maxConcurrent = editMaxConcurrentValue.value
    } else {
      ElMessage.error(res.message || '修改失败')
    }
  } catch (error) {
    ElMessage.error('修改失败: ' + (error.message || ''))
  } finally {
    updatingMaxConcurrent.value = false
  }
}

// ============ 管理账号 ============
const openManageAccounts = (row) => {
  manageTask.value = row
  selectedRemove.value = []
  removeFilterGroups.value = []
  addAccountsGroup.value = []
  addAccountsText.value = ''
  showManageDialog.value = true
}

const handleChatSessionPageChange = () => {
  currentChatSessionId.value = ''
  currentChatSessionInfo.value = null
  detailMessages.value = []
  messageTotal.value = 0
  if (detailTask.value) {
    fetchChatSessions(detailTask.value.id)
  }
}

const handleSessionStatusChange = () => {
  sessionListPage.value = 1
  handleChatSessionPageChange()
}

const handleAddAccounts = async () => {
  if (!manageTask.value) return

  let accounts = addAccountsText.value.split('\n').map(s => s.trim()).filter(s => s)

  if (addAccountsGroup.value.length > 0) {
    for (const g of addAccountsGroup.value) {
      try {
        const res = await api.get('/whatsapp/accounts/by-group', { params: { group: g } })
        if (res.code === 0 && Array.isArray(res.data)) {
          accounts.push(...res.data.map(a => a.account))
        }
      } catch (e) { }
    }
  }

  accounts = [...new Set(accounts)]
  if (accounts.length === 0) {
    ElMessage.warning('请选择分组或输入账号')
    return
  }

  managingAccounts.value = true
  try {
    const res = await api.post(`/chat/tasks/${manageTask.value.id}/accounts`, { accounts })
    if (res.code === 0) {
      ElMessage.success(`已添加 ${res.data.added} 个账号`)
      manageTask.value.accounts = [...new Set([...manageTask.value.accounts, ...accounts])]
      addAccountsText.value = ''
      addAccountsGroup.value = []
      fetchTasks()
    } else {
      ElMessage.error(res.message || '添加失败')
    }
  } catch (e) {
    ElMessage.error('添加失败: ' + (e.message || ''))
  } finally {
    managingAccounts.value = false
  }
}

const handleRemoveAccounts = async () => {
  if (!manageTask.value || selectedRemove.value.length === 0) return
  try {
    await ElMessageBox.confirm(`确定移除 ${selectedRemove.value.length} 个账号？`, '提示', { type: 'warning' })
  } catch (e) {
    return
  }

  managingAccounts.value = true
  try {
    const res = await api.post(`/chat/tasks/${manageTask.value.id}/accounts/remove`, {
      accounts: selectedRemove.value
    })
    if (res.code === 0) {
      ElMessage.success(`已移除 ${res.data.removed} 个账号`)
      manageTask.value.accounts = manageTask.value.accounts.filter(a => !selectedRemove.value.includes(a))
      selectedRemove.value = []
      fetchTasks()
    } else {
      ElMessage.error(res.message || '移除失败')
    }
  } catch (e) {
    ElMessage.error('移除失败: ' + (e.message || ''))
  } finally {
    managingAccounts.value = false
  }
}

// ============ 数据获取 ============
const fetchAccountGroups = async () => {
  try {
    const res = await api.get('/whatsapp/accounts/groups')
    if (res.code === 0) accountGroups.value = res.data || []
  } catch (error) { }
}

const fetchContainers = async () => {
  try {
    const res = await api.get('/containers/list')
    if (res.code === 0) containers.value = res.data || []
  } catch (error) { }
}

const openCreateDialog = async () => {
  if (chatMode.value === 'device_task') {
    Object.assign(createForm, deviceChatTimingDefaults)
    weeklyPairRepeatLimits.value = makeWeeklyPairRepeatLimits()
    deviceQuotaSchedule.value = makeDeviceQuotaSchedule()
    await fetchContainers()
  } else if (chatMode.value === 'web') {
    Object.assign(createForm, webChatTimingDefaults)
  }
  editingTaskId.value = ''
  createStep.value = 0
  showCreateDialog.value = true
  if (chatMode.value === 'device') {
    createForm.dailyConfigs = makeDefaultDailyConfigs()
  } else {
    await fetchAccountGroups()
  }
}

const openEditDialog = (task) => {
  editingTaskId.value = task.id
  createStep.value = 1
  createForm.language = task.language || 'pt'
  createForm.minRounds = task.minRounds || 4
  createForm.maxRounds = task.maxRounds || 6
  createForm.maxConcurrent = task.maxConcurrent || 2
  createForm.pairIntervalMin = task.pairIntervalMin || 30
  createForm.pairIntervalMax = task.pairIntervalMax || 45
  createForm.dailyConfigs = (task.dailyConfigs && task.dailyConfigs.length === 30)
    ? task.dailyConfigs.map(item => ({ ...item }))
    : makeDefaultDailyConfigs()
  showCreateDialog.value = true
}

const fetchAccounts = async () => {
  try {
    if (chatMode.value === 'device') {
      const res = await api.get('/devices/list', { params: { page: 1, page_size: 1000 } })
      if (res.code === 0) {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || [])
        allAccounts.value = data.map(device => ({
          account: device.wsNumber,
          status: device.wsStatus,
          isLogin: false,
          containerNumber: device.containerNumber,
          wsStatus: device.wsStatus,
          environmentStatus: device.environmentStatus
        })).filter(item => item.account)
      }
      return
    }
    const res = await api.get('/whatsapp/accounts/list')
    if (res.code === 0) {
      let data = res.data
      if (data && data.data && Array.isArray(data.data)) data = data.data
      allAccounts.value = data || []
    }
  } catch (error) { }
}

const fetchTasks = async () => {
  loading.value = true
  try {
    const params = { page: page.value, page_size: pageSize.value, execution_mode: chatMode.value, ...taskSortParams() }
    if (chatMode.value !== 'device' && filterStatus.value) params.status = filterStatus.value
    const res = await api.get('/chat/tasks', { params })
    if (res.code === 0) {
      tasks.value = res.data.data || []
      total.value = res.data.total || 0
    }
  } catch (error) {
    ElMessage.error('获取任务列表失败')
  } finally {
    loading.value = false
  }
}

const { handleSortChange: handleTaskSortChange, sortParams: taskSortParams } = useListSort(fetchTasks)

watch(chatMode, () => {
  filterStatus.value = ''
  fetchTasks()
})

const handleSaveDailyConfigs = async () => {
  if (!editingTaskId.value) return
  const invalidDaily = createForm.dailyConfigs.find(item => item.minDelay > item.maxDelay)
  if (invalidDaily) {
    ElMessage.warning(`第 ${invalidDaily.day} 天的范围配置无效`)
    return
  }
  const minRounds = Number(createForm.minRounds)
  const maxRounds = Number(createForm.maxRounds)
  const maxConcurrent = Number(createForm.maxConcurrent)
  const pairIntervalMin = Number(createForm.pairIntervalMin)
  const pairIntervalMax = Number(createForm.pairIntervalMax)
  if (!Number.isFinite(minRounds) || !Number.isFinite(maxRounds) || !Number.isFinite(maxConcurrent) || minRounds < 1 || maxRounds < minRounds || maxConcurrent < 1) {
    ElMessage.warning('全局对话轮数或最大并发配置无效')
    return
  }
  if (!Number.isFinite(pairIntervalMin) || !Number.isFinite(pairIntervalMax) || pairIntervalMin < 1 || pairIntervalMax < pairIntervalMin) {
    ElMessage.warning('全局配对间隔范围无效')
    return
  }
  creating.value = true
  try {
    const res = await api.put(`/chat/tasks/${editingTaskId.value}/daily-configs`, { dailyConfigs: createForm.dailyConfigs, language: createForm.language, minRounds, maxRounds, maxConcurrent, pairIntervalMin, pairIntervalMax })
    if (res.code === 0) {
      ElMessage.success('每日配置已保存')
      showCreateDialog.value = false
      editingTaskId.value = ''
      fetchTasks()
    } else {
      ElMessage.error(res.message || '保存失败')
    }
  } catch (error) {
    ElMessage.error('保存失败: ' + (error.message || ''))
  } finally {
    creating.value = false
  }
}

// ============ 创建任务 ============
const goCreateNextStep = () => {
  if (chatMode.value !== 'device' && !createForm.name) {
    ElMessage.warning('请输入任务名称')
    return
  }
  createStep.value = 1
}

const handleCreate = async () => {
  if (chatMode.value !== 'device' && !createForm.name) {
    ElMessage.warning('请输入任务名称')
    return
  }
  if (chatMode.value === 'device_task' && createForm.containers.length === 0) {
    ElMessage.warning('请选择容器')
    return
  }
  if (chatMode.value === 'web' && (!createForm.accountGroups || createForm.accountGroups.length === 0)) {
    ElMessage.warning('请选择账号分组')
    return
  }
  if (chatMode.value === 'device' && createForm.dailyConfigs.length !== 30) {
    ElMessage.warning('请先生成 1-30 天的每日配置')
    return
  }
  if (chatMode.value === 'device_task' && !validWeeklyPairRepeatLimits(weeklyPairRepeatLimits.value)) {
    ElMessage.warning('单配对每周单日上限须填写第1至4周，每项为 0～9999 的整数')
    return
  }
  if (chatMode.value === 'device') {
    const invalidDaily = createForm.dailyConfigs.find(item => item.minDelay > item.maxDelay)
    if (invalidDaily) {
      ElMessage.warning(`第 ${invalidDaily.day} 天的范围配置无效`)
      return
    }
  }
  if (createForm.minDelay > createForm.maxDelay) {
    ElMessage.warning('最小消息间隔不能大于最大间隔')
    return
  }
  if (createForm.minRounds > createForm.maxRounds) {
    ElMessage.warning('最少轮数不能大于最多轮数')
    return
  }
  if (chatMode.value === 'device_task' && [createForm.firstReceiptMinutes, createForm.matchTimeoutMinutes].some(value =>
    !Number.isInteger(value) || value < 1 || value > 9999)) {
    ElMessage.warning('匹配期限须为 1～9999 分钟')
    return
  }
  if (chatMode.value === 'device_task' && (!Number.isInteger(createForm.pairIntervalMin) ||
    !Number.isInteger(createForm.pairIntervalMax) || createForm.pairIntervalMin < 1 || createForm.pairIntervalMax > 9999)) {
    ElMessage.warning('单账号匹配间隔须为 1～9999 分钟')
    return
  }
  if (createForm.pairIntervalMin > createForm.pairIntervalMax) {
    ElMessage.warning('最小配对间隔不能大于最大间隔')
    return
  }

  if (chatMode.value === 'device_task' && createSelectedOccupiedContainers.value.length) {
    try {
      await ElMessageBox.confirm(
        `以下容器当前被占用：${occupiedContainersText(createSelectedOccupiedContainers.value)}。任务创建后需等待容器释放才能启动，是否继续创建？`,
        '容器占用提示',
        { type: 'warning', confirmButtonText: '继续创建', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
  }

  creating.value = true
  try {
    const res = await api.post('/chat/tasks', {
      ...createForm,
      executionMode: chatMode.value,
      accountGroup: createForm.accountGroups.join(','),
      containers: chatMode.value === 'device' ? [] : createForm.containers,
      quotaSchedule: chatMode.value === 'device_task' ? deviceQuotaSchedule.value : undefined,
      weeklyPairRepeatLimits: chatMode.value === 'device_task' ? [...weeklyPairRepeatLimits.value] : undefined,
      dailyConfigs: chatMode.value === 'device' ? createForm.dailyConfigs : undefined
    })
    if (res.code === 0) {
      ElMessage.success('任务创建成功')
      showCreateDialog.value = false
      createForm.name = ''
      createForm.accountGroups = []
      createForm.containers = []
      createForm.minRegistrationDays = 0
      createForm.dailyConfigs = []
      weeklyPairRepeatLimits.value = makeWeeklyPairRepeatLimits()
      deviceQuotaSchedule.value = makeDeviceQuotaSchedule()
      fetchTasks()
    }
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '创建失败'))
  } finally {
    creating.value = false
  }
}

// ============ 任务操作 ============
const handleStart = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要启动任务 "${row.name}" 吗？`, '提示', { type: 'info' })
    const res = await api.post(`/chat/tasks/${row.id}/start`)
    if (res.code === 0) { ElMessage.success('任务已启动'); fetchTasks() }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '启动失败'))
  }
}

const handlePause = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要暂停任务 "${row.name}" 吗？`, '提示', { type: 'warning' })
    const res = await api.post(`/chat/tasks/${row.id}/pause`)
    if (res.code === 0) { ElMessage.success('任务已暂停'); fetchTasks() }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '暂停失败'))
  }
}

const handleResume = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要恢复任务 "${row.name}" 吗？`, '提示', { type: 'info' })
    const res = await api.post(`/chat/tasks/${row.id}/resume`)
    if (res.code === 0) { ElMessage.success('任务已恢复'); fetchTasks() }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '恢复失败'))
  }
}

const handleStop = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要停止任务 "${row.name}" 吗？`, '提示', { type: 'warning' })
    const res = await api.post(`/chat/tasks/${row.id}/stop`)
    if (res.code === 0) { ElMessage.success('任务已停止'); fetchTasks() }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '停止失败'))
  }
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要删除任务 "${row.name}" 吗？`, '提示', { type: 'warning' })
    const res = await api.delete(`/chat/tasks/${row.id}`)
    if (res.code === 0) { ElMessage.success('删除成功'); fetchTasks() }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '删除失败'))
  }
}

// ============ 任务详情 ============
const refreshAccountsStatus = async () => {
  if (chatMode.value === 'device') {
    await fetchAccounts()
    return
  }
  try {
    const res = await api.get('/whatsapp/accounts/list', { params: { page: 1, page_size: 1000 } })
    if (res.code === 0) {
      let data = res.data
      if (data && data.data && Array.isArray(data.data)) data = data.data
      allAccounts.value = Array.isArray(data) ? data : []
    }
  } catch (error) { }
}

const onMessageFilterChange = () => {
  messagePage.value = 1
  handleMessagePageChange()
}

const resetMessageFilter = () => {
  messageFilterAccount.value = ''
  messageFilterStatus.value = ''
  messagePage.value = 1
  handleMessagePageChange()
}

// 同一对号码可能因 A/B 方向不同拆成多条会话，展示和计数都需要合并这些会话。
const currentRelatedSessionIds = () => {
  if (currentChatSessionInfo.value?.relatedSessionIds?.length) {
    return currentChatSessionInfo.value.relatedSessionIds
  }
  const listed = chatSessionList.value.find(item => item.session.id === currentChatSessionId.value)
  return listed?.session?.relatedSessionIds || []
}

const handleMessagePageChange = () => {
  if (currentChatSessionId.value) return fetchChatMessagesOnly()
  return fetchTaskMessages()
}

const fetchTaskMessages = async () => {
  if (!detailTask.value) return
  const seq = ++messageLoadSeq
  messageLoading.value = true
  try {
    const params = {
      page: messagePage.value,
      page_size: messagePageSize.value
    }
    if (messageFilterStatus.value) params.status = messageFilterStatus.value
    if (messageFilterAccount.value) params.account = messageFilterAccount.value

    if (currentChatSessionId.value) {
      params.session_id = currentChatSessionId.value
      const relatedIds = currentRelatedSessionIds()
      if (relatedIds.length > 0) params.session_ids = relatedIds.join(',')
    }

    const res = await api.get(`/chat/tasks/${detailTask.value.id}`, { params })
    if (res.code === 0) {
      detailMessages.value = res.data.messages || []
      messageTotal.value = res.data.total || 0
    }
  } catch (error) {
    console.error(error)
  } finally {
    if (seq === messageLoadSeq) messageLoading.value = false
  }
}

const groupedAccounts = ref([])
const showTaskDetail = async (row) => {
  showDetailDialog.value = true
  detailLoading.value = true
  detailTask.value = row
  detailRegistrationDay.value = chatMode.value === 'device' && row.day ? row.day : null
  detailRegistrationDayAccounts.value = row.registrationDayAccounts || {}
  sessions.value = []
  deviceAccountStatuses.value = {}
  deviceAccountStates.value = {}
  pairDailyStats.value = {}
  accountQuotaDays.value = {}
  detailMessages.value = []
  messageLoading.value = false
  messageLoadSeq += 1
  messageFilterStatus.value = ''
  messageFilterAccount.value = ''
  showAllAccounts.value = false
  showAllSessions.value = false

  currentChatSessionId.value = ''
  currentChatSessionInfo.value = null
  messageTotal.value = 0
  sessionListPage.value = 1
  sessionStatusFilter.value = ''
  clearPairSearch()

  try {
    await fetchChatSessions(row.id)
    await refreshAccountsStatus()

    // ✅ 修改 1：加上分页参数，强制后端只返回前 20 条消息和基础信息
    const detailParams = { page: 1, page_size: 20 }
    if (detailRegistrationDay.value) detailParams.registration_day = detailRegistrationDay.value
    const res = await api.get(`/chat/tasks/${row.id}`, { params: detailParams })
    
    if (res.code === 0) {
      detailTask.value = { ...res.data.task, registrationDayAccounts: detailRegistrationDayAccounts.value }
      const candidateSet = new Set(detailRegistrationCandidates.value)
      sessions.value = detailRegistrationDay.value
        ? (res.data.sessions || []).filter(session => candidateSet.has(session.accountA) && candidateSet.has(session.accountB))
        : (res.data.sessions || [])
      accountPairs.value = res.data.account_pairs || {}
      groupedAccounts.value = res.data.grouped_accounts || []
      deviceAccountStatuses.value = res.data.device_account_statuses || {}
      deviceAccountStates.value = res.data.device_account_states || {}
      accountUniquePairs.value = res.data.account_unique_pairs || {}
      accountTaskTotalPairs.value = res.data.account_task_total_pairs || {} 
      pairDailyStats.value = res.data.pair_daily_stats || {}
      accountQuotaDays.value = res.data.account_quota_days || {}
      
      // ✅ 接收后端返回的默认消息列表
      detailMessages.value = res.data.messages || []
      messageTotal.value = res.data.total || 0

      await nextTick()
    }
  } catch (error) {
    ElMessage.error('获取任务详情失败')
  } finally {
    detailLoading.value = false
  }

  if (detailTimer.value) clearInterval(detailTimer.value)
  detailTimer.value = setInterval(async () => {
    if (!showDetailDialog.value || !detailTask.value) return
    if (detailTask.value.status === 'completed' || detailTask.value.status === 'stopped') {
      return
    }

    try {
      const taskId = detailTask.value.id
      if (chatMode.value === 'device_task' && !listRefreshing.value) {
        await fetchChatSessions(taskId)
        if (!showDetailDialog.value || detailTask.value?.id !== taskId) return
      }

      // ✅ 定时刷新也带上分页参数
      const detailParams = { page: 1, page_size: 20 }
      if (detailRegistrationDay.value) detailParams.registration_day = detailRegistrationDay.value
      const res = await api.get(`/chat/tasks/${taskId}`, { params: detailParams })
      if (res.code === 0) {
        const candidateSet = new Set(detailRegistrationCandidates.value)
        sessions.value = detailRegistrationDay.value
          ? (res.data.sessions || []).filter(session => candidateSet.has(session.accountA) && candidateSet.has(session.accountB))
          : (res.data.sessions || [])
        detailTask.value = { ...res.data.task, registrationDayAccounts: detailRegistrationDayAccounts.value }
        if (chatMode.value === 'device_task') {
          deviceAccountStatuses.value = res.data.device_account_statuses || {}
          deviceAccountStates.value = res.data.device_account_states || {}
          groupedAccounts.value = res.data.grouped_accounts || []
        }
        accountPairs.value = res.data.account_pairs || {}
        accountUniquePairs.value = res.data.account_unique_pairs || {}
        // ✅ 修改 2：定时刷新时也要更新 taskTotalPairs
        accountTaskTotalPairs.value = res.data.account_task_total_pairs || {}
        pairDailyStats.value = res.data.pair_daily_stats || {}
        accountQuotaDays.value = res.data.account_quota_days || {}

        if (currentChatSessionId.value) {
          const latestSession = sessions.value.find(s => s.id === currentChatSessionId.value)
          if (latestSession) {
            // 详情接口返回的会话不带合并会话 ID，定时刷新时保留左侧列表里已合并的相关会话。
            const relatedSessionIds = currentChatSessionInfo.value?.relatedSessionIds?.length
              ? currentChatSessionInfo.value.relatedSessionIds
              : currentRelatedSessionIds()
            currentChatSessionInfo.value = { ...latestSession, relatedSessionIds }
          }
        }
      }

      const isSessionCompleted = currentChatSessionInfo.value && currentChatSessionInfo.value.status === 'completed'

      if (currentChatSessionId.value && !isSessionCompleted) {
        await fetchChatMessagesOnly()
      }

    } catch (error) { }
  }, 20000)

  if (refreshAccountTimer.value) clearInterval(refreshAccountTimer.value)
  refreshAccountTimer.value = setInterval(() => {
    if (showDetailDialog.value) {
      refreshAccountsStatus()
    }
  }, 60000)
}

const fetchChatMessagesOnly = async (throwOnFailure = false) => {
  if (!detailTask.value || !currentChatSessionId.value) return
  const taskId = detailTask.value.id
  const seq = ++messageLoadSeq
  messageLoading.value = true
  try {
    const params = {
      session_id: currentChatSessionId.value,
      page: messagePage.value,
      page_size: messagePageSize.value,
      ...messageSortParams()
    }
    if (messageFilterStatus.value) params.status = messageFilterStatus.value
    const relatedIds = currentRelatedSessionIds()
    if (relatedIds.length > 0) params.session_ids = relatedIds.join(',')

    const res = await api.get(`/chat/tasks/${taskId}/messages`, { params })
    if (res.code !== 0) throw new Error(res.message || '获取会话消息失败')
    if (detailTask.value?.id === taskId && currentChatSessionId.value === params.session_id &&
      messagePage.value === params.page && messagePageSize.value === params.page_size &&
      (messageFilterStatus.value || '') === (params.status || '')) {
      detailMessages.value = res.data.messages || []
      messageTotal.value = res.data.total || 0
    }
  } catch (error) {
    if (throwOnFailure) throw error
  } finally {
    if (seq === messageLoadSeq) messageLoading.value = false
  }
}

const { sortField: messageSortField, sortOrder: messageSortOrder, handleSortChange: handleMessageSortChange, sortParams: messageSortParams } = useListSort(() => fetchChatMessagesOnly())
const applyMessageSort = () => {
  if (messageSortField.value && !messageSortOrder.value) messageSortOrder.value = 'desc'
  messagePage.value = 1
  fetchChatMessagesOnly()
}

const closeDetail = () => {
  if (detailTimer.value) { clearInterval(detailTimer.value); detailTimer.value = null }
  if (refreshAccountTimer.value) { clearInterval(refreshAccountTimer.value); refreshAccountTimer.value = null }
  messageLoadSeq += 1
  messageLoading.value = false
  showAllAccounts.value = false
  showAllSessions.value = false
  clearPairSearch()
}

// ============ 生命周期 ============
onMounted(() => {
  if (chatMode.value === 'device') fetchContainers()
  else fetchAccountGroups()
  fetchAccounts()
  fetchTasks()
})

onBeforeUnmount(() => {
  if (detailTimer.value) { clearInterval(detailTimer.value); detailTimer.value = null }
  if (refreshAccountTimer.value) { clearInterval(refreshAccountTimer.value); refreshAccountTimer.value = null }
})
</script>

<style scoped>
.daily-accounts-list { display:flex; flex-wrap:wrap; gap:8px; max-height:360px; overflow-y:auto; padding:4px; }
.form-tip-inline { margin-left:8px; color:#86909c; font-size:12px; }
.chat { width: 100%; min-width: 0; }
.chat-task-table { width: 100% !important; min-width: 0; }
.chat-task-table :deep(.el-table__inner-wrapper),
.chat-task-table :deep(.el-table__header-wrapper),
.chat-task-table :deep(.el-table__body-wrapper) { width: 100%; }
.registration-age-card { margin-top: 16px; }
.registration-age-title { display: flex; align-items: baseline; gap: 12px; }
.registration-age-title small { color: var(--el-text-color-secondary, #909399); font-size: 12px; font-weight: 400; }
.detail-account-summary { display: flex; flex-wrap: wrap; gap: 18px; margin: 12px 0; padding: 11px 14px; border: 1px solid var(--el-border-color-lighter, #ebeef5); border-radius: 8px; background: var(--el-fill-color-light, #f8fafc); color: var(--el-text-color-secondary, #606266); font-size: 13px; }
.detail-account-summary b { color: var(--el-text-color-primary, #303133); font-size: 15px; }
.detail-account-summary .is-success { color: var(--el-color-success, #67c23a); }
.detail-account-summary .is-warning, .is-warning { color: var(--el-color-warning, #e6a23c); }
.is-success { color: var(--el-color-success, #67c23a); }
.is-info { color: var(--el-text-color-secondary, #909399); }
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 8px;
}

.create-chat-dialog :deep(.el-dialog__header) {
  padding: 20px 24px 16px;
  border-bottom: 1px solid #f0f0f0;
}

.create-chat-dialog :deep(.el-dialog__title) {
  font-size: 18px;
  font-weight: 600;
  color: #1d2129;
}

.create-chat-dialog :deep(.el-dialog__body) {
  padding: 20px 24px 8px;
  max-height: 65vh;
  overflow-y: auto;
}

.create-chat-dialog :deep(.el-dialog__footer) {
  padding: 16px 24px 20px;
  border-top: 1px solid #f0f0f0;
}

.create-chat-dialog :deep(.el-dialog__body::-webkit-scrollbar) {
  width: 4px;
}

.create-chat-dialog :deep(.el-dialog__body::-webkit-scrollbar-thumb) {
  background: #d0d0d0;
  border-radius: 2px;
}

.form-section {
  margin-bottom: 24px;
}

.form-section:last-child {
  margin-bottom: 0;
}

.daily-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  color: #86909c;
}

.daily-range {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.daily-range :deep(.el-input-number) {
  width: 96px;
}

.global-chat-config {
  margin-top: 20px;
  padding: 16px 18px 2px;
  border: 1px solid #edf0f5;
  border-radius: 8px;
  background: #fafbfc;
}

.section-title {
  display: flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: #1d2129;
  margin-bottom: 16px;
}

.section-line {
  display: inline-block;
  width: 3px;
  height: 16px;
  background: #409eff;
  border-radius: 2px;
  margin-right: 10px;
}

.form-tip {
  font-size: 12px;
  color: #86909c;
  margin-top: 4px;
  line-height: 1.5;
}

.slider-wrapper {
  display: flex;
  align-items: center;
  gap: 16px;
}

.slider-wrapper :deep(.el-slider) {
  flex: 1;
  min-width: 120px;
}

.slider-value {
  font-size: 14px;
  font-weight: 500;
  color: #409eff;
  min-width: 44px;
  text-align: center;
}

.range-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.range-wrapper .el-input-number {
  width: 110px;
}

.range-wrapper.device-match-interval .el-input-number {
  width: 168px;
  flex-shrink: 0;
}

.device-match-interval + .form-tip {
  flex-basis: 100%;
}

.range-sep {
  color: #86909c;
  font-size: 14px;
  padding: 0 2px;
}

.range-unit {
  color: #86909c;
  font-size: 13px;
  margin-left: 4px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.message-list::-webkit-scrollbar {
  width: 6px;
}

.message-list::-webkit-scrollbar-track {
  background: #e4e7ed;
  border-radius: 3px;
}

.message-list::-webkit-scrollbar-thumb {
  background: #c0c4cc;
  border-radius: 3px;
}

.message-list::-webkit-scrollbar-thumb:hover {
  background: #a0a4ac;
}

.daily-whatsapp-chat {
  background: #efeae2;
  border-radius: 8px;
  padding: 14px 12px;
  max-height: 380px;
  overflow-y: auto;
}

.detail-whatsapp-chat {
  max-height: none;
  min-height: 0;
  border-radius: 0;
  background-color: #efeae2;
  background-image: radial-gradient(#d7d0c7 0.8px, transparent 0.8px);
  background-size: 16px 16px;
}

.detail-chat-bubble {
  max-width: min(70%, 520px);
  position: relative;
  padding: 7px 10px 5px;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
  box-shadow: 0 1px 1px rgba(0, 0, 0, .12);
  color: #111b21;
}

.detail-message-row { margin-bottom: 12px; }
.detail-message {
  display: flex;
  flex-direction: column;
  margin: 0;
}
.detail-message.is-outgoing { align-items: flex-end; }
.detail-message.is-incoming { align-items: flex-start; }
.detail-chat-sender {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin: 0 2px 3px;
  color: #667781;
  font-size: 11px;
  line-height: 1.2;
}
.detail-message.is-outgoing .detail-chat-sender { color: #4b7f4a; }
.detail-chat-sender > span:first-child { font-weight: 700; }
.detail-chat-round { color: #8696a0; font-size: 10px; }
.detail-chat-bubble::before {
  content: '';
  position: absolute;
  top: 0;
  width: 0;
  height: 0;
  border-style: solid;
}
.detail-chat-bubble.is-incoming::before {
  left: -6px;
  border-width: 0 7px 7px 0;
  border-color: transparent #fff transparent transparent;
}
.detail-chat-bubble.is-outgoing::before {
  right: -6px;
  border-width: 7px 0 0 7px;
  border-color: transparent transparent transparent #d9fdd3;
}

.detail-chat-bubble.is-outgoing {
  background: #d9fdd3 !important;
}

.detail-chat-bubble.is-incoming {
  background: #fff !important;
  border: 0 !important;
}

.detail-bubble-meta {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  color: #667781;
  font-size: 10px;
  line-height: 1.2;
  white-space: nowrap;
}

.detail-bubble-meta .status-delivered,
.detail-bubble-meta .status-read {
  color: #53bdeb;
}

.detail-bubble-meta .status-failed {
  color: #d93025;
}

.detail-message-error {
  max-width: min(70%, 520px);
  margin-top: 4px;
  padding: 5px 8px;
  border-radius: 6px;
  background: rgba(211, 47, 47, .1);
  color: #d93025;
  font-size: 11px;
  text-align: left;
  word-break: break-word;
}
.detail-message.is-outgoing .detail-message-error { text-align: right; }
.detail-simulated-message {
  margin: 2px 0 12px;
  color: #8696a0;
  font-size: 11px;
  text-align: center;
}

.daily-chat-layout {
  display: flex;
  gap: 14px;
  min-height: 430px;
}

.daily-chat-participants {
  width: 240px;
  flex: 0 0 240px;
  border: 1px solid #e5e6eb;
  border-radius: 8px;
  padding: 12px;
  background: #fff;
}

.daily-chat-panel {
  flex: 1;
  min-width: 0;
  border: 1px solid #dfe3e8;
  border-radius: 8px;
  padding: 12px;
  background: #f7f9fa;
}

.daily-chat-panel-title {
  color: #1f2329;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
}

.daily-chat-pairs { display:flex; flex-direction:column; gap:8px; max-height:360px; overflow-y:auto; }
.daily-chat-pair { display:flex; align-items:center; gap:5px; font-size:12px; }

.daily-chat-message {
  display: flex;
  margin: 6px 0;
}

.daily-chat-message.is-outgoing {
  justify-content: flex-end;
}

.daily-chat-message.is-incoming {
  justify-content: flex-start;
}

.daily-chat-bubble {
  max-width: 72%;
  padding: 7px 10px 5px;
  border-radius: 8px;
  box-shadow: 0 1px 1px rgba(0, 0, 0, .08);
  background: #fff;
}

.is-outgoing .daily-chat-bubble {
  background: #d9fdd3;
}

.daily-chat-sender {
  color: #667781;
  font-size: 11px;
  margin-bottom: 3px;
}

.daily-chat-text {
  color: #111b21;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.45;
}

.daily-chat-meta {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  color: #667781;
  font-size: 10px;
  margin-top: 3px;
}

.daily-chat-status.status-failed { color: #d93025; }
.daily-chat-status.status-sent { color: #667781; }
.daily-chat-status.status-delivered,
.daily-chat-status.status-read { color: #53bdeb; }

.chat-detail-dialog :deep(.el-dialog__body) {
  padding: 0 22px 22px;
  max-height: 78vh;
  overflow-x: hidden;
  overflow-y: auto;
}
.chat-detail-hero {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin: -2px -22px 16px;
  padding: 20px 22px 18px;
  color: #fff;
  background: linear-gradient(135deg, #2563eb 0%, #4f46e5 55%, #7c3aed 100%);
  border-radius: 0 0 16px 16px;
}
.chat-detail-kicker { display: block; font-size: 12px; opacity: .78; margin-bottom: 6px; }
.chat-detail-hero h3 { margin: 0 0 6px; font-size: 20px; letter-spacing: .2px; }
.chat-detail-hero p { margin: 0; font-size: 12px; opacity: .82; }
.chat-detail-hero-status { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; font-size: 11px; opacity: .9; white-space: nowrap; }
.chat-detail-hero-status .el-tag { border: 0; }
.chat-detail-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 16px; }
.chat-detail-metrics > div { padding: 13px 15px; border: 1px solid var(--el-border-color-lighter, #ebeef5); border-radius: 10px; background: var(--el-fill-color-light, #f8fafc); }
.chat-detail-metrics span { display: block; color: var(--el-text-color-secondary, #909399); font-size: 12px; margin-bottom: 6px; }
.chat-detail-metrics strong { color: var(--el-text-color-primary, #303133); font-size: 22px; line-height: 1; }
.chat-detail-metrics strong.is-active { color: var(--el-color-success, #67c23a); }
.chat-detail-flow { display: flex; align-items: center; padding: 13px 16px; margin-bottom: 16px; border: 1px solid var(--el-border-color-lighter, #ebeef5); border-radius: 12px; background: var(--el-fill-color-blank, #fff); }
.chat-flow-step { display: flex; align-items: center; gap: 7px; color: var(--el-text-color-secondary, #909399); font-size: 12px; white-space: nowrap; }
.chat-flow-step i { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; color: #fff; background: #94a3b8; font-style: normal; font-size: 11px; font-weight: 700; box-shadow: 0 0 0 4px rgba(148,163,184,.12); }
.chat-flow-step.is-done { color: var(--el-color-primary, #409eff); font-weight: 600; }
.chat-flow-step.is-done i { background: var(--el-color-primary, #409eff); box-shadow: 0 0 0 4px rgba(64,158,255,.13); }
.chat-flow-step.is-active i { background: var(--el-color-success, #67c23a); animation: chat-flow-pulse 1.5s ease-in-out infinite; }
.chat-flow-line { flex: 1; height: 2px; min-width: 20px; margin: 0 10px; background: repeating-linear-gradient(90deg, #b8c3d3 0 7px, transparent 7px 13px); }
@keyframes chat-flow-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.13); } }

@media (prefers-color-scheme: dark) {
  .chat-detail-hero { color: #f8fafc; }
  .chat-detail-metrics > div, .chat-detail-flow { background: var(--el-bg-color-overlay, #20242c); }
}

@media (max-width: 700px) {
  .daily-chat-layout { flex-direction: column; }
  .daily-chat-participants { width: auto; flex-basis: auto; max-height: 150px; overflow-y: auto; }
}

@media (max-width: 700px) {
  .chat-detail-hero { flex-direction: column; }
  .chat-detail-hero-status { align-items: flex-start; }
  .chat-detail-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .chat-detail-flow { overflow-x: auto; }
}

@media (max-width: 768px) {
  .create-chat-dialog :deep(.el-dialog) {
    width: 95% !important;
  }

  .range-wrapper .el-input-number {
    width: 80px;
  }

  .slider-wrapper {
    flex-direction: column;
    gap: 8px;
  }

  .slider-wrapper .el-slider {
    width: 100%;
  }
}
.chat-task-name { display: inline-flex; align-items: center; gap: 8px; }
.chat-task-status-dot { width: 9px; height: 9px; flex: 0 0 9px; border-radius: 50%; background: var(--el-color-info); }
.chat-task-status-dot[data-status="running"] { background: var(--el-color-success); }
.chat-task-status-dot[data-status="paused"], .chat-task-status-dot[data-status="syncing"] { background: var(--el-color-warning); }
.chat-task-status-dot[data-status="completed"] { background: var(--el-color-primary); }
.chat-task-status-dot[data-status="stopped"] { background: var(--el-color-danger); }
.chat-session-count {
  margin-inline-start: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: normal;
  white-space: nowrap;
}
.chat-session-account {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  vertical-align: middle;
}
.chat-header-account {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  vertical-align: middle;
}
.chat-header-account :deep(.el-button) {
  margin-left: 0;
  font-weight: normal;
}
.chat-session-ws-tag {
  height: 18px;
  padding: 0 5px;
  line-height: 16px;
  font-size: 10px;
  font-weight: normal;
}
.device-chat-state-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  margin-top: 12px;
  padding: 0 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary, #606266);
}
.device-chat-state-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.device-chat-state-legend .device-chat-state-tip {
  color: var(--el-text-color-secondary, #909399);
}
.device-chat-state-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  flex: 0 0 8px;
  border-radius: 50%;
  margin-right: 4px;
  vertical-align: middle;
  background: var(--el-color-info, #909399);
}
.device-chat-state-dot.state-cooldown { background: var(--el-color-warning, #e6a23c); }
.device-chat-state-dot.state-matching { background: var(--el-color-primary, #409eff); }
.device-chat-state-dot.state-waiting { background: var(--el-color-success, #67c23a); }
.device-chat-state-legend .device-chat-state-dot { margin-right: 0; }
.container-occupancy-alert { margin-top: 8px; }

.chat-session-prep-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin-top: 6px;
  font-size: 11px;
  color: var(--el-text-color-secondary, #909399);
}
.chat-session-prep-row .el-tag {
  flex-shrink: 0;
  height: 19px;
  font-size: 11px;
}
.chat-session-prep-detail {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.device-chat-prep-card {
  min-width: 0;
  padding: 12px 16px;
  background: #fff;
  border-bottom: 1px solid #ebeef5;
}
.device-chat-prep-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}
.device-chat-prep-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.device-chat-prep-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  white-space: nowrap;
}
.device-chat-prep-updated {
  flex-shrink: 0;
  font-size: 11px;
  color: #909399;
}
.device-chat-prep-detail {
  margin-bottom: 8px;
  font-size: 12px;
  color: #606266;
  line-height: 1.45;
}
.device-chat-prep-flow {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 7px 0 9px;
  overflow-x: auto;
}
.device-chat-prep-step {
  display: flex;
  align-items: flex-start;
  flex: 1 1 0;
  gap: 6px;
  min-width: 104px;
  color: #909399;
  font-size: 12px;
}
.device-chat-prep-step > i {
  display: grid;
  place-items: center;
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #c0c4cc;
  color: #fff;
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}
.device-chat-prep-step > div {
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 2px;
  min-width: 0;
}
.device-chat-prep-step strong {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.device-chat-prep-step span {
  color: #a8abb2;
  font-size: 11px;
  line-height: 1.35;
}
.device-chat-prep-step.is-done { color: #409eff; }
.device-chat-prep-step.is-done > i { background: #409eff; }
.device-chat-prep-step.is-active { color: #67c23a; }
.device-chat-prep-step.is-active > i {
  background: #67c23a;
  animation: chat-flow-pulse 1.5s ease-in-out infinite;
}
.device-chat-prep-step.is-failed { color: #f56c6c; }
.device-chat-prep-step.is-failed > i { background: #f56c6c; }
.device-chat-prep-line {
  flex: 0 0 12px;
  height: 2px;
  margin-top: 8px;
  background: repeating-linear-gradient(90deg, #c0c4cc 0 5px, transparent 5px 9px);
}
.device-chat-prep-accounts {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 8px;
  border-top: 1px dashed #ebeef5;
}
.device-chat-prep-account {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 12px;
  color: #606266;
}
.device-chat-prep-role {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ecf5ff;
  color: #409eff;
  font-size: 10px;
  font-weight: 700;
}
.device-chat-prep-account-number {
  font-weight: 600;
  color: #303133;
}
.device-chat-prep-account .el-tag {
  height: 19px;
  font-size: 11px;
}
.device-chat-prep-contacts {
  color: #606266;
}
.device-chat-prep-contacts.is-synced { color: #67c23a; }
.device-chat-prep-contacts.is-syncing { color: #e6a23c; }
.device-chat-prep-contacts.is-retrying { color: #f56c6c; }
.device-chat-prep-error {
  color: #f56c6c;
  word-break: break-all;
}
.device-chat-prep-retry {
  color: #e6a23c;
}
.device-chat-prep-deadlines {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 8px;
  padding-top: 7px;
  border-top: 1px dashed #ebeef5;
  color: #909399;
  font-size: 11px;
}
.device-chat-prep-deadlines .is-overdue { color: #f56c6c; }

@media (max-width: 900px) {
  .device-chat-prep-updated { display: none; }
  .device-chat-prep-step { min-width: 104px; }
}
</style>
