<template>
  <div class="devices-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>云手机管理</h3>
          <p>管理现有容器中的云手机及其运行状态</p>
        </div>
        <div class="toolbar-actions">
          <el-button type="primary" plain @click="openStats"><el-icon><DataLine /></el-icon>统计</el-button>
          <el-button @click="refreshCurrent"><el-icon><Refresh /></el-icon>刷新</el-button>
        </div>
      </div>
    </el-card>

    <el-card class="page-tabs">
      <div class="management-split">
        <aside class="group-panel">
          <div class="group-panel-title"><span>容器编号</span><small>由云手机系统同步</small></div>
          <button class="group-item all-containers-item" :class="{ active: !deviceFilters.containerNumber }" @click="selectContainer('')"><span class="group-item-main"><el-icon><Folder /></el-icon><span><strong>全部容器</strong><small v-if="allContainerSummary.onlineLimit > 0" class="container-capacity">在线 {{ allContainerSummary.onlineCount }}/{{ allContainerSummary.onlineLimit }} · <b>容量 {{ allContainerSummary.count }}/{{ allContainerSummary.count + allContainerSummary.availableSlots }}</b></small><small v-else class="container-capacity"><b>容量 {{ allContainerSummary.count }}/{{ allContainerSummary.count + allContainerSummary.availableSlots }}</b></small><small class="container-capacity">内存 {{ allContainerMetrics.memory }} · 硬盘剩余 {{ allContainerMetrics.disk }}</small><small class="container-capacity ws-status-counts">WS 状态 {{ formatWSStatusCounts(allContainerSummary.wsStatusCounts) }}</small><small class="container-capacity">最后同步 {{ allContainerSummary.updatedAt ? formatDateTime(allContainerSummary.updatedAt) : '-' }}</small></span></span><b>{{ containerGroups.length }}</b></button>
          <div v-for="provider in providerGroups" :key="provider.name" class="provider-group" :class="{ collapsed: !isProviderExpanded(provider.name) }">
            <button type="button" class="provider-title" :aria-expanded="isProviderExpanded(provider.name)" @click="toggleProvider(provider.name)"><span><el-icon><Connection /></el-icon>{{ provider.name }}<el-tag size="small" :type="providerStatusFor(provider.name).status === 'online' ? 'success' : 'danger'">平台{{ providerStatusFor(provider.name).status === 'online' ? '在线' : '离线' }}</el-tag></span><span class="provider-title-right"><b>{{ provider.containers.length }}</b><el-icon class="provider-toggle"><ArrowDown /></el-icon></span></button>
            <div v-show="isProviderExpanded(provider.name)" class="provider-containers">
              <button v-for="item in provider.containers" :key="item.name" class="group-item container-item" :class="{ active: deviceFilters.containerNumber === item.name }" @click="selectContainer(item.name)">
            <span class="group-item-main"><el-icon><Folder /></el-icon><span><strong>{{ item.name }}</strong><small class="container-capacity container-occupancy" :class="{ 'is-occupied': item.occupant, 'is-abnormal': item.abnormal }" :title="containerOccupancyTitle(item)">{{ containerOccupancyLabel(item) }}</small><small v-if="item.onlineLimit > 0" class="container-capacity">在线 {{ item.onlineCount }}/{{ item.onlineLimit }} · <b>容量 {{ item.count }}/{{ item.count + item.availableSlots }}</b></small><small v-else class="container-capacity"><b>容量 {{ item.count }}/{{ item.count + item.availableSlots }}</b></small><small class="container-capacity">端口 {{ item.port || '-' }}</small><small class="container-capacity">内存 {{ item.memoryUsagePercent != null ? `${item.memoryUsagePercent}%` : '-' }} · 硬盘剩余 {{ item.diskFreeGB != null ? `${item.diskFreeGB} GB` : '-' }}</small><small class="container-capacity ws-status-counts">WS 状态 {{ formatWSStatusCounts(item.wsStatusCounts) }}</small><small class="container-capacity">最后同步 {{ item.updatedAt ? formatDateTime(item.updatedAt) : '-' }}</small></span></span>
            <span class="group-item-side"><el-button link size="small" title="创建设备" aria-label="创建设备" :disabled="createCapacity(item) <= 0" @click.stop="openCreateDevices(item)"><el-icon><Plus /></el-icon></el-button><el-button link size="small" title="编辑容器" aria-label="编辑容器" @click.stop="openEditContainer(item)"><el-icon><Edit /></el-icon></el-button><el-button link size="small" title="切换IP" aria-label="切换IP" :loading="switchingContainerIP === item.name" :disabled="Boolean(switchingContainerIP)" @click.stop="switchContainerIP(item)"><el-icon><Switch /></el-icon></el-button><el-button link size="small" type="danger" title="删除空容器" aria-label="删除空容器" :disabled="item.count > 0" @click.stop="deleteContainer(item)"><el-icon><Delete /></el-icon></el-button></span>
              </button>
            </div>
          </div>
        </aside>
        <main class="management-main">
          <div class="filters">
            <el-input v-model="deviceFilters.serialNumber" placeholder="搜索序列号" clearable />
            <el-input v-model="deviceFilters.wsNumber" placeholder="搜索 WS 号码" clearable />
            <el-select v-model="deviceFilters.country" placeholder="国家" clearable>
              <el-option label="巴西" value="巴西" />
              <el-option label="美国" value="美国" />
              <el-option label="菲律宾" value="菲律宾" />
            </el-select>
            <el-input v-model="deviceFilters.matchCount" type="number" min="0" step="1" placeholder="互聊搭档数量" clearable @keyup.enter="queryDevices" />
            <el-select v-model="deviceFilters.wsStatus" placeholder="WS状态" clearable>
              <el-option label="未注册" value="unregistered" /><el-option label="注册中" value="registering" /><el-option label="选择生日" value="birthday_select" /><el-option label="家长关联" value="parental_link" /><el-option label="正常" value="normal" /><el-option label="登出" value="logout" /><el-option label="封禁" value="banned" /><el-option label="待审核" value="pending_review" /><el-option label="审核中" value="in_review" /><el-option label="禁言" value="muted" /><el-option label="申诉中" value="appealing" /><el-option label="异常" value="abnormal" />
            </el-select>
            <el-select v-model="deviceFilters.deviceStatus" placeholder="设备状态" clearable>
              <el-option label="已开机" value="online" /><el-option label="已关机" value="offline" />
            </el-select>
            <el-select v-model="deviceFilters.agentStatus" placeholder="适配器状态" clearable>
              <el-option label="在线" value="online" /><el-option label="离线" value="offline" />
            </el-select>
            <el-select v-model="deviceFilters.webStatus" placeholder="网页状态" clearable>
              <el-option label="已关联" value="linked" /><el-option label="未关联" value="unlinked" />
            </el-select>
            <el-select v-model="deviceFilters.environmentStatus" placeholder="环境检测" clearable>
              <el-option label="未开始" value="not_started" /><el-option label="检测中" value="checking" /><el-option label="有效" value="valid" /><el-option label="无效" value="invalid" />
            </el-select>
            <el-button type="primary" @click="queryDevices">查询</el-button>
            <el-dropdown type="danger" @command="handleBatchDelete">
              <el-button type="danger">批量删除<el-icon class="el-icon--right"><ArrowDown /></el-icon></el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="banned">删除全部封禁/待审核/审核中设备</el-dropdown-item>
                  <el-dropdown-item command="invalid-environment">删除全部无效环境设备</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
          <div class="device-table-toolbar"><span>云手机列表</span><div class="device-table-toolbar-actions"><el-dropdown @command="handleBatchWebAction"><el-button size="small">网页操作<el-icon class="el-icon--right"><ArrowDown /></el-icon></el-button><template #dropdown><el-dropdown-menu><el-dropdown-item command="online" :disabled="!selectedWebOnlineDevices.length">批量网页上线</el-dropdown-item><el-dropdown-item command="offline" :disabled="!selectedWebOfflineDevices.length">批量网页下线</el-dropdown-item></el-dropdown-menu></template></el-dropdown><el-button type="primary" plain size="small" :disabled="!selectedScreenDevices.length" @click="openSelectedScreens">查看画面</el-button><TableColumnSettings v-model:columns="deviceColumns" storage-key="table-columns:devices:v4" :required-keys="['selection', 'serialNumber', 'wsNumber', 'actions']" /></div></div>
          <el-table ref="devicesTableRef" class="devices-table" :data="devices" row-key="id" v-loading="loading" :row-class-name="deviceRowClassName" @selection-change="selectedDevices = $event" @sort-change="handleDeviceSortChange">
            <template v-for="column in visibleDeviceColumns" :key="column.key">
            <el-table-column v-if="column.key === 'selection'" type="selection" width="48" :reserve-selection="true" />
            <el-table-column v-if="column.key === 'serialNumber'" prop="serialNumber" label="序列号" min-width="210" fixed="left" sortable="custom"><template #default="{ row }"><span class="copy-cell"><span>{{ row.serialNumber || '-' }}</span><el-button link size="small" title="复制序列号" :disabled="!row.serialNumber" @click="copyToClipboard(row.serialNumber, '已复制序列号')"><el-icon><DocumentCopy /></el-icon></el-button></span></template></el-table-column>
            <el-table-column v-if="column.key === 'wsNumber'" prop="wsNumber" label="WS号码" min-width="180" fixed="left" sortable="custom"><template #default="{ row }"><span class="copy-cell"><span>{{ row.wsNumber || '-' }}</span><el-button link size="small" title="复制 WS 号码" :disabled="!row.wsNumber" @click="copyToClipboard(row.wsNumber, '已复制 WS 号码')"><el-icon><DocumentCopy /></el-icon></el-button></span></template></el-table-column>
            <el-table-column v-if="column.key === 'matchCount'" prop="matchCount" label="互聊搭档" min-width="100" align="center"><template #default="{ row }"><el-button link type="primary" :disabled="!row.matchCount" @click="openMatchRecords(row)">{{ row.matchCount || 0 }}</el-button></template></el-table-column>
            <el-table-column v-if="column.key === 'wsStatus'" prop="wsStatus" label="WS状态" min-width="100" sortable="custom">
              <template #default="{ row }">
                <el-tooltip :content="wsStatusTooltip(row)" :disabled="!wsStatusTooltip(row)" placement="top">
                  <el-tag :type="matchWSStatusType(row.wsStatus)">{{ wsStatusLabel(row.wsStatus) }}</el-tag>
                </el-tooltip>
              </template>
            </el-table-column>
            <el-table-column v-if="column.key === 'environmentStatus'" prop="environmentStatus" label="环境检测" min-width="110" sortable="custom"><template #default="{ row }"><el-tag :type="environmentStatusType(row.environmentStatus)">{{ environmentStatusLabel(row.environmentStatus) }}</el-tag></template></el-table-column>
            <el-table-column v-if="column.key === 'deviceStatus'" prop="deviceStatus" label="设备状态" min-width="110" sortable="custom"><template #default="{ row }"><el-tag :type="normalizeRuntimeStatus(row.deviceStatus) === 'online' ? 'success' : 'info'">{{ deviceStatusLabel(row.deviceStatus) }}</el-tag></template></el-table-column>
            <el-table-column v-if="column.key === 'agentStatus'" prop="agentStatus" label="适配器状态" min-width="110" sortable="custom"><template #default="{ row }"><el-tag :type="normalizeRuntimeStatus(row.agentStatus) === 'online' ? 'success' : normalizeRuntimeStatus(row.agentStatus) === 'offline' ? 'danger' : 'info'">{{ agentStatusLabel(row.agentStatus) }}</el-tag></template></el-table-column>
            <el-table-column v-if="column.key === 'webStatus'" prop="webStatus" label="网页状态" min-width="100" sortable="custom"><template #default="{ row }"><el-tag :type="row.webStatus === 'linked' ? 'success' : 'info'">{{ row.webStatus === 'linked' ? '已关联' : '未关联' }}</el-tag></template></el-table-column>
            <el-table-column v-if="column.key === 'webAccountStatus'" prop="webAccountStatus" label="网页账号状态" min-width="120"><template #default="{ row }"><el-tag :type="webAccountStatusType(row.webAccountStatus)" size="small">{{ webAccountStatusLabel(row.webAccountStatus) }}</el-tag></template></el-table-column>
            <el-table-column v-if="column.key === 'wsExceptions'" label="WS 异常次数" width="125" align="center">
              <template #default="{ row }">
                <el-button v-if="wsExceptionCount(row) > 0" link type="primary" @click="openWSExceptions(row)">{{ wsExceptionCount(row) }}</el-button>
                <span v-else>0</span>
              </template>
            </el-table-column>
            <el-table-column v-if="column.key === 'wsRegisteredAt'" prop="wsRegisteredAt" label="WS注册时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.wsRegisteredAt) }}</template></el-table-column>
            <el-table-column v-if="column.key === 'mutedAt'" prop="mutedAt" label="禁言时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.mutedAt) }}</template></el-table-column>
            <el-table-column v-if="column.key === 'muteEndAt'" prop="muteEndAt" label="禁言结束时间" min-width="190" sortable="custom"><template #default="{ row }"><span class="mute-end-time">{{ formatDateTime(row.muteEndAt) }}<small v-if="row.muteEndAt">{{ muteCountdown(row.muteEndAt) }}</small></span></template></el-table-column>
            <el-table-column v-if="column.key === 'bannedAt'" prop="bannedAt" label="封禁时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.bannedAt) }}</template></el-table-column>
            <el-table-column v-if="column.key === 'appealAt'" prop="appealAt" label="申诉时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.appealAt) }}</template></el-table-column>
            <el-table-column v-if="column.key === 'logoutAt'" prop="logoutAt" label="登出时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.logoutAt) }}</template></el-table-column>
            <el-table-column v-if="column.key === 'country'" prop="country" label="国家" min-width="90" sortable="custom"><template #default="{ row }">{{ row.country || '-' }}</template></el-table-column>
            <el-table-column v-if="column.key === 'proxyGroup'" label="代理分组" min-width="140"><template #default="{ row }"><span>{{ row.proxyGroup || containerByNumber(row.containerNumber)?.proxyGroups?.[0] || '-' }}</span></template></el-table-column>
            <el-table-column v-if="column.key === 'pairingCode'" prop="pairingCode" label="配对码" min-width="120" sortable="custom"><template #default="{ row }">{{ row.pairingCode || '-' }}</template></el-table-column>
            <el-table-column v-if="column.key === 'twoFactorPassword'" prop="twoFactorPassword" label="两步认证密码" min-width="140" sortable="custom"><template #default="{ row }">{{ row.twoFactorPassword || '-' }}</template></el-table-column>
            <el-table-column v-if="column.key === 'actions'" class-name="device-operation-column" label-class-name="device-operation-column" label="操作" :width="operationColumnWidth" :min-width="operationColumnWidth" fixed="right"><template #default="{ row }"><el-button link :type="normalizeRuntimeStatus(row.deviceStatus) === 'online' ? 'danger' : 'success'" @click="togglePower(row)">{{ normalizeRuntimeStatus(row.deviceStatus) === 'online' ? '关机' : '开机' }}</el-button><el-button link type="success" :disabled="!canSendMessage(row)" @click="openMessage(row)">发消息</el-button><el-dropdown trigger="click" @command="command => handleWebAction(command, row)"><el-button link type="primary">网页操作<el-icon class="el-icon--right"><ArrowDown /></el-icon></el-button><template #dropdown><el-dropdown-menu><el-dropdown-item v-if="row.webStatus !== 'linked'" command="webLink" :disabled="!canWebLink(row)">匹配码登录</el-dropdown-item><el-dropdown-item v-if="row.webStatus !== 'linked'" command="webLinkQR" :disabled="!canWebLink(row)">二维码登录</el-dropdown-item><el-dropdown-item v-if="row.webStatus !== 'linked'" command="officialQR" :disabled="!canWebLink(row)">官方二维码登录</el-dropdown-item><el-dropdown-item v-if="row.webStatus === 'linked'" command="webOnline" :disabled="!canWebOnline(row)">网页上线</el-dropdown-item><el-dropdown-item v-if="row.webStatus === 'linked'" command="webOffline" :disabled="!canWebOffline(row)">网页下线</el-dropdown-item><el-dropdown-item v-if="row.webStatus === 'linked'" command="webMessage" :disabled="!canWebMessage(row)">网页发消息</el-dropdown-item></el-dropdown-menu></template></el-dropdown><el-dropdown trigger="click" @command="command => handleDeviceAction(command, row)"><el-button link type="primary">更多<el-icon class="el-icon--right"><MoreFilled /></el-icon></el-button><template #dropdown><el-dropdown-menu><el-dropdown-item command="screen" :disabled="normalizeRuntimeStatus(row.deviceStatus) !== 'online'">查看手机画面</el-dropdown-item><el-dropdown-item v-if="!row.twoFactorPassword" command="twoFactor" :disabled="!canSendMessage(row)">两步认证</el-dropdown-item><el-dropdown-item command="syncContacts" :disabled="!canSendMessage(row)">同步联系人</el-dropdown-item><el-dropdown-item v-if="canDeleteDevice(row)" command="delete" divided>删除</el-dropdown-item></el-dropdown-menu></template></el-dropdown></template></el-table-column>
            </template>
          </el-table>
          <div class="pager"><el-pagination v-model:current-page="devicePage" v-model:page-size="devicePageSize" :page-sizes="[10, 20, 50, 100]" :total="deviceTotal" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchDevices" @current-change="fetchDevices" /></div>
        </main>
      </div>
    </el-card>

    <el-dialog v-model="createDeviceVisible" title="创建设备" width="440px">
      <el-form label-width="100px">
        <el-form-item label="容器编号"><span>{{ createDeviceForm.containerNumber || '-' }}</span></el-form-item>
        <el-form-item label="剩余容量"><span>{{ createDeviceForm.availableSlots }}</span></el-form-item>
        <el-form-item label="创建数量" required><el-input-number v-model="createDeviceForm.count" :min="1" :max="Math.max(1, createDeviceForm.createLimit)" :disabled="createDeviceForm.createLimit <= 0" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="createDeviceVisible = false">取消</el-button><el-button type="primary" :loading="createDeviceLoading" :disabled="createDeviceForm.createLimit <= 0" @click="createDevices">创建</el-button></template>
    </el-dialog>

    <el-dialog v-model="editVisible" title="编辑容器" width="520px">
      <el-form :model="editForm" label-width="90px">
        <el-form-item label="容器编号"><span>{{ editingContainer?.containerNumber || '-' }}</span></el-form-item>
        <el-form-item label="代理分组">
          <el-select v-model="editForm.proxyGroup" placeholder="请选择代理分组" style="width:100%">
            <el-option v-for="item in proxyGroups" :key="item.name" :label="`${item.name}（${item.count}个）`" :value="item.name" />
          </el-select>
          <div class="form-tip">保存后，容器内账号和设备会在该代理分组内按代理使用次数重新分配。</div>
        </el-form-item>
        <el-form-item label="端口">
          <el-input v-model="editForm.port" placeholder="状态同步端口，也可手动填写" clearable />
          <div class="form-tip">状态同步会自动更新端口；也可以在这里手动填写或覆盖。</div>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="editVisible = false">取消</el-button><el-button type="primary" :loading="editLoading" @click="updateContainer">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="messageVisible" title="向云手机发消息" width="520px">
      <el-form :model="messageForm" label-width="90px">
        <el-form-item label="设备序列号"><span>{{ messageDevice?.serialNumber || '-' }}</span></el-form-item>
        <el-form-item label="发送号码"><span>{{ messageDevice?.wsNumber || '-' }}</span></el-form-item>
        <el-form-item label="接收号码" required><el-input v-model="messageForm.receiverNumber" placeholder="请输入 WhatsApp 接收号码" /></el-form-item>
        <el-form-item label="消息内容" required><el-input v-model="messageForm.content" type="textarea" :rows="4" placeholder="请输入文本消息" /></el-form-item>
        <div v-if="messageLoading" class="receipt-countdown">消息已下发，等待云手机异步回执：{{ messageReceiptCountdown }} 秒</div>
      </el-form>
      <template #footer><el-button v-if="messageLoading" type="warning" plain @click="cancelMessageWait">取消等待</el-button><el-button v-else @click="messageVisible = false">取消</el-button><el-button type="primary" :loading="messageLoading" :disabled="messageLoading" @click="sendMessage">发送</el-button></template>
    </el-dialog>

    <el-dialog v-model="contactsVisible" title="同步联系人" width="520px">
      <el-form :model="contactsForm" label-width="90px">
        <el-form-item label="设备序列号"><span>{{ contactsDevice?.serialNumber || '-' }}</span></el-form-item>
        <el-form-item label="号码列表" required>
          <el-input v-model="contactsForm.numbers" type="textarea" :rows="6" placeholder="每行一个号码，也可用逗号分隔，例如：5511999999999" />
          <div class="form-tip">只需要号码列表，系统会去重后下发同步命令。</div>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="contactsVisible = false">取消</el-button><el-button type="primary" :loading="contactsLoading" @click="syncContacts">同步</el-button></template>
    </el-dialog>

    <el-dialog v-model="webLinkVisible" :title="webLinkTitle" width="560px" :close-on-click-modal="false" :close-on-press-escape="false" :show-close="false">
      <div class="web-link-status">
        <div class="web-link-countdown" :class="{ expired: webLinkState === 'timeout' }">{{ formatWebLinkCountdown(webLinkRemaining) }}</div>
        <div class="web-link-meta"><span>设备：{{ webLinkDevice?.serialNumber || '-' }}</span><span>WS 号码：{{ webLinkDevice?.wsNumber || '-' }}</span></div>
        <div class="web-link-state">{{ webLinkStatusText }}</div>
      </div>
      <div v-if="webLinkMode === 'code' && webLinkCode" class="web-link-code">
        <span>配对码</span><b>{{ webLinkCode }}</b>
        <el-button link type="primary" @click="copyToClipboard(webLinkCode, '已复制配对码')"><el-icon><DocumentCopy /></el-icon></el-button>
      </div>
      <div v-if="webLinkMode === 'qr' && webLinkQRCode" class="web-link-qr">
        <img :src="`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(webLinkQRCode)}`" alt="WhatsApp 登录二维码" />
        <div class="qr-tip">请使用手机 WhatsApp 扫描二维码完成登录</div>
      </div>
      <div class="web-link-log-title">事件日志</div>
      <div class="web-link-events">
        <div v-for="(item, index) in webLinkEvents" :key="index" class="web-link-event" :class="item.type">
          <span class="time">{{ item.time }}</span><span class="message">{{ item.message }}</span>
        </div>
      </div>
      <template #footer>
        <el-button v-if="webLinkRunning" type="danger" plain :loading="webLinkCancelling" @click="cancelWebLink">取消登录</el-button>
        <el-button v-else @click="disposeWebLinkDialog">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="officialQRVisible" title="官方二维码登录" width="560px" :close-on-click-modal="false">
      <div class="official-qr-meta">设备：{{ officialQRDevice?.serialNumber || '-' }}　WS 号码：{{ officialQRDevice?.wsNumber || '-' }}</div>
      <div ref="officialQRPasteRef" class="official-qr-paste" tabindex="0" @click="officialQRPasteRef?.focus()">
        <el-icon class="official-qr-icon"><Picture /></el-icon>
        <div class="official-qr-title">按 Ctrl+V 粘贴二维码截图</div>
        <div class="official-qr-tip">支持 PNG / JPG / JPEG 截图，识别后直接下发到云手机，不等待关联结果</div>
      </div>
      <div class="official-qr-actions">
        <el-button size="small" :loading="officialQRUploading" @click="officialQRFileInput?.click()">选择二维码截图</el-button>
      </div>
      <input ref="officialQRFileInput" type="file" accept="image/png,image/jpeg,image/gif" style="display:none" @change="handleOfficialQRFileInput" />
      <el-alert v-if="officialQRError" :title="officialQRError" type="error" :closable="false" show-icon class="official-qr-alert" />
      <el-alert v-if="officialQRResult" title="二维码识别成功，已下发给云手机" type="success" :closable="false" show-icon class="official-qr-alert" />
      <div v-if="officialQRResult" class="official-qr-result"><span>二维码内容</span><code>{{ officialQRResult }}</code></div>
      <template #footer><el-button @click="officialQRVisible = false">关闭</el-button></template>
    </el-dialog>

    <el-dialog v-model="webMessageVisible" title="发送网页消息" width="620px" :close-on-click-modal="false">
      <el-form :model="webMessageForm" label-width="110px">
        <el-form-item label="设备序列号"><span>{{ webMessageDevice?.serialNumber || '-' }}</span></el-form-item>
        <el-form-item label="WS 号码"><span>{{ webMessageDevice?.wsNumber || '-' }}</span></el-form-item>
        <el-form-item label="接收号码" required><el-input v-model="webMessageForm.receiverNumber" placeholder="请输入 WhatsApp 接收号码" /></el-form-item>
        <el-form-item label="消息类型" required>
          <el-radio-group v-model="webMessageForm.messageType">
            <el-radio-button value="text">文本</el-radio-button>
            <el-radio-button value="link">链接</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="webMessageForm.messageType === 'text'" label="消息内容" required>
          <el-input v-model="webMessageForm.content" type="textarea" :rows="4" placeholder="请输入文本消息" />
        </el-form-item>
        <template v-else>
          <el-form-item label="快捷模板">
            <el-select v-model="webMessageTemplateId" placeholder="选择常用链接模板" clearable style="width:100%" @change="applyWebMessageTemplate">
              <el-option v-for="tpl in webMessageTemplates" :key="tpl.id" :label="tpl.name" :value="tpl.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="链接标题"><el-input v-model="webMessageForm.linkTitle" placeholder="请输入链接标题（可选）" /></el-form-item>
          <el-form-item label="链接描述" required><el-input v-model="webMessageForm.linkBody" type="textarea" :rows="2" placeholder="请输入链接描述" /></el-form-item>
          <el-form-item label="链接地址" required><el-input v-model="webMessageForm.linkUrl" placeholder="请输入链接URL" /></el-form-item>
          <el-form-item label="图片URL"><el-input v-model="webMessageForm.linkImage" placeholder="请输入图片URL（可选）" /></el-form-item>
          <el-form-item label="按钮文字"><el-input v-model="webMessageForm.linkButton" placeholder="请输入按钮文字（可选，默认：查看详情）" /></el-form-item>
        </template>
      </el-form>
      <template #footer><el-button @click="webMessageVisible = false">取消</el-button><el-button type="primary" :loading="webMessageLoading" @click="sendWebMessage">发送</el-button></template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="注册详情" width="1100px"><el-table :data="details" v-loading="detailLoading"><el-table-column prop="id" label="ID" min-width="220" show-overflow-tooltip sortable /><el-table-column prop="deviceSerial" label="设备序列号" min-width="180" sortable /><el-table-column prop="number" label="号码" min-width="150" sortable /><el-table-column prop="otp" label="OTP" min-width="100" sortable /><el-table-column prop="otpTime" label="OTP时间" min-width="170" sortable /><el-table-column prop="currentStep" label="当前步骤" min-width="110" sortable /><el-table-column prop="errorMessage" label="错误描述" min-width="180" sortable /><el-table-column prop="status" label="状态" min-width="100" sortable><template #default="{ row }"><el-tag>{{ detailLabel(row.status) }}</el-tag></template></el-table-column></el-table></el-dialog>
    <el-dialog v-model="wsExceptionsVisible" title="WS 异常记录" width="540px">
      <p>{{ wsExceptionDevice?.wsNumber || wsExceptionDevice?.serialNumber }}</p>
      <el-alert v-if="wsExceptionsError" :title="wsExceptionsError" type="error" :closable="false" />
      <el-table v-else :data="wsExceptionRecords" v-loading="wsExceptionsLoading" max-height="400" empty-text="暂无已保存的异常记录">
        <el-table-column prop="status" label="异常名称" min-width="145" sortable>
          <template #default="{ row }">{{ wsStatusLabel(row.status) }}</template>
        </el-table-column>
        <el-table-column prop="at" label="时间" sortable>
          <template #default="{ row }">{{ formatDateTime(row.at) }}</template>
        </el-table-column>
      </el-table>
    </el-dialog>
    <el-dialog v-model="matchVisible" title="互聊搭档记录-真机" width="1400px">
      <div class="match-header">设备：{{ matchDevice?.serialNumber || '-' }}　WS号码：{{ matchDevice?.wsNumber || '-' }}<span class="match-stats">配对记录数：<b>{{ matchTotalMatches }}</b>　|　不同搭档数：<b>{{ matchUniquePartners }}</b></span></div>
      <el-table :data="matchRecords" v-loading="matchLoading" empty-text="暂无互聊搭档记录" @sort-change="handleMatchSortChange">
        <el-table-column prop="partnerSerialNumber" label="序列号" min-width="175" sortable="custom">
          <template #default="{ row }"><el-tag :type="matchWSStatusType(row.partnerWsStatus)" size="small">{{ row.partnerSerialNumber || '—' }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="partner" label="WS号码" min-width="145" sortable="custom">
          <template #default="{ row }"><el-tag :type="matchWSStatusType(row.partnerWsStatus)" size="small">{{ row.partner || '—' }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="partnerWsStatus" label="WS状态" min-width="95" sortable="custom">
          <template #default="{ row }"><el-tag :type="matchWSStatusType(row.partnerWsStatus)" size="small">{{ wsStatusLabel(row.partnerWsStatus) }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="partnerProvider" label="Provider" min-width="120" sortable="custom" />
        <el-table-column prop="partnerContainerNumber" label="容器编号" min-width="110" sortable="custom" />
        <el-table-column prop="partnerProxyGroup" label="代理分组" min-width="130" sortable="custom" />
        <el-table-column prop="partnerPairingCode" label="配对码" min-width="120" sortable="custom" />
        <el-table-column prop="partnerTwoFactorPassword" label="两步认证密码" min-width="145" sortable="custom" />
        <el-table-column prop="partnerWsRegisteredAt" label="WS注册时间" min-width="165" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.partnerWsRegisteredAt) }}</template></el-table-column>
        <el-table-column prop="partnerMutedAt" label="禁言时间" min-width="165" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.partnerMutedAt) }}</template></el-table-column>
        <el-table-column prop="partnerBannedAt" label="封禁时间" min-width="165" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.partnerBannedAt) }}</template></el-table-column>
        <el-table-column prop="partnerEnvironmentStatus" label="环境检测" min-width="95" sortable="custom"><template #default="{ row }">{{ environmentStatusLabel(row.partnerEnvironmentStatus) }}</template></el-table-column>
        <el-table-column prop="partnerDeviceStatus" label="设备状态" min-width="95" sortable="custom"><template #default="{ row }">{{ row.partnerDeviceStatus === 'online' ? '已开机' : '已关机' }}</template></el-table-column>
        <el-table-column prop="partnerWebStatus" label="网页状态" min-width="95" sortable="custom"><template #default="{ row }">{{ row.partnerWebStatus === 'linked' ? '已关联' : '未关联' }}</template></el-table-column>
        <el-table-column prop="createdAt" label="配对记录" min-width="150" sortable="custom"><template #default="{ row }">真机互聊 · {{ row.status === 'paired' ? '已配对' : row.status }}<br>{{ formatDateTime(row.createdAt) }}</template></el-table-column>
        <el-table-column label="操作" width="180" fixed="right"><template #default="{ row }"><el-button link type="primary" :disabled="!canSendMatchMessage(row, false)" @click="openMatchMessage(row, false)">主动发</el-button><el-button link type="success" :disabled="!canSendMatchMessage(row, true)" @click="openMatchMessage(row, true)">对方回复</el-button></template></el-table-column>
      </el-table>
      <div class="pager"><el-pagination v-model:current-page="matchPage" v-model:page-size="matchPageSize" :total="matchTotal" layout="total, prev, pager, next" @current-change="fetchMatchRecords" /></div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowDown, Connection, DataLine, Delete, DocumentCopy, Edit, Folder, MoreFilled, Plus, Refresh, Switch } from '@element-plus/icons-vue'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import { copyToClipboard } from '@/utils/clipboard'
import { containerOccupancyLabel, containerOccupancyTitle } from '@/utils/containerOccupancy'
import { getErrorMessage } from '@/utils/errors'
import { moveScreenWindowToOtherDisplay, requestScreenDetails } from '@/utils/screenWindow'
import TableColumnSettings from '@/components/TableColumnSettings.vue'

const router = useRouter()

const loading = ref(false); const detailLoading = ref(false); const silentRefreshing = ref(false); let silentRefreshTimer
const countdownNow = ref(Date.now()); let countdownTimer
const devicesTableRef = ref(null); const operationColumnWidth = ref(180)
const devices = ref([]); const selectedDevices = ref([]); const deviceTotal = ref(0); const devicePage = ref(1); const devicePageSize = ref(20); const containers = ref([]); const proxyGroups = ref([]); const switchingContainerIP = ref('')
const details = ref([]); const detailVisible = ref(false); const createDeviceVisible = ref(false); const createDeviceLoading = ref(false); const editVisible = ref(false); const editLoading = ref(false); const editingContainer = ref(null)
const matchVisible = ref(false); const matchLoading = ref(false); const matchDevice = ref(null); const matchRecords = ref([]); const matchPage = ref(1); const matchPageSize = ref(20); const matchTotal = ref(0); const matchTotalMatches = ref(0); const matchUniquePartners = ref(0)
const collapsedProviders = ref(new Set())
const messageVisible = ref(false); const messageLoading = ref(false); const messageReceiptCountdown = ref(0); const messageWaitCancelled = ref(false); const messageDevice = ref(null); const messageForm = reactive({ receiverNumber: '', content: '' })
const contactsVisible = ref(false); const contactsLoading = ref(false); const contactsDevice = ref(null); const contactsForm = reactive({ numbers: '' })
const webLinkVisible = ref(false); const webLinkMode = ref('code'); const webLinkDevice = ref(null); const webLinkCode = ref(''); const webLinkQRCode = ref(''); const webLinkEvents = ref([]); const webLinkRunning = ref(false); const webLinkCancelling = ref(false); const webLinkState = ref('loading'); const webLinkRemaining = ref(0); let webLinkExpireAt = 0; let webLinkTimer; let webLinkPollTimer; let webLinkPolling = false
const webMessageVisible = ref(false); const webMessageLoading = ref(false); const webMessageDevice = ref(null); const webMessageTemplates = ref([]); const webMessageTemplateId = ref(''); const webMessageForm = reactive({ receiverNumber: '', messageType: 'text', content: '', linkTitle: '', linkBody: '', linkUrl: '', linkImage: '', linkButton: '查看详情' })
const officialQRVisible = ref(false); const officialQRDevice = ref(null); const officialQRUploading = ref(false); const officialQRError = ref(''); const officialQRResult = ref(''); const officialQRPasteRef = ref(null); const officialQRFileInput = ref(null)
const deviceFilters = reactive({ serialNumber: '', containerNumber: '', country: '', wsNumber: '', wsStatus: '', deviceStatus: '', agentStatus: '', webStatus: '', environmentStatus: '', matchCount: '' })
const deviceColumns = ref([
  { key: 'selection', label: '选择', visible: true },
  { key: 'serialNumber', label: '序列号', visible: true },
  { key: 'wsNumber', label: 'WS号码', visible: true },
  { key: 'matchCount', label: '互聊搭档', visible: true },
  { key: 'wsStatus', label: 'WS状态', visible: true },
  { key: 'environmentStatus', label: '环境检测', visible: true },
  { key: 'deviceStatus', label: '设备状态', visible: true },
  { key: 'agentStatus', label: '适配器状态', visible: true },
  { key: 'webStatus', label: '网页状态', visible: true },
  { key: 'webAccountStatus', label: '网页账号状态', visible: true },
  { key: 'wsExceptions', label: 'WS 异常次数', visible: true },
  { key: 'wsRegisteredAt', label: 'WS注册时间', visible: true },
  { key: 'mutedAt', label: '禁言时间', visible: true },
  { key: 'muteEndAt', label: '禁言结束时间', visible: true },
  { key: 'bannedAt', label: '封禁时间', visible: true },
  { key: 'appealAt', label: '申诉时间', visible: true },
  { key: 'logoutAt', label: '登出时间', visible: true },
  { key: 'country', label: '国家', visible: true },
  { key: 'proxyGroup', label: '代理分组', visible: true },
  { key: 'pairingCode', label: '配对码', visible: true },
  { key: 'twoFactorPassword', label: '两步认证密码', visible: true },
  { key: 'actions', label: '操作', visible: true },
])
const visibleDeviceColumns = computed(() => deviceColumns.value.filter(column => column.visible !== false || ['selection', 'actions'].includes(column.key)))
const providerStatuses = ref([]); const providerStatusFor = name => providerStatuses.value.find(item => item.provider === name) || { status: 'offline' }
const createDeviceForm = reactive({ containerNumber: '', availableSlots: 0, createLimit: 0, count: 1 })
const editForm = reactive({ proxyGroup: '', port: '' })
const mergeWSStatusCounts = (total, counts) => {
  const merged = Object.assign(Object.create(null), total)
  for (const [status, count] of Object.entries(counts)) {
    merged[status] = (merged[status] || 0) + Number(count)
  }
  return merged
}
const formatWSStatusCounts = counts => {
  const labels = { unregistered: '未注册', registering: '注册中', birthday_select: '选择生日', parental_link: '家长关联', normal: '正常', registered: '正常', logout: '登出', banned: '封禁', pending_review: '待审核', in_review: '审核中', muted: '禁言', appealing: '申诉中', abnormal: '异常' }
  const grouped = {}
  for (const [status, count] of Object.entries(counts)) {
    const label = Object.hasOwn(labels, status) ? labels[status] : '未知'
    grouped[label] = (grouped[label] || 0) + count
  }
  return [...new Set([...Object.values(labels), '未知'])]
    .filter(label => grouped[label])
    .map(label => `${label} ${grouped[label]}`)
    .join(' · ') || '—'
}

const containerGroups = computed(() => {
  const groups = new Map(containers.value.map(item => [item.containerNumber, {
    name: item.containerNumber,
    provider: item.provider || '',
    // deviceCount 是后端按容器统计的真实设备总数，不能再叠加当前分页数据。
    count: item.deviceCount == null ? null : Number(item.deviceCount),
    countAuthoritative: item.deviceCount != null,
    wsStatusCounts: item.wsStatusCounts || {},
    updatedAt: item.updatedAt || '',
    proxyGroups: item.proxyGroups || [],
    onlineCount: Number(item.onlineCount || 0),
    onlineLimit: Number(item.onlineLimit || 0),
    availableSlots: Number(item.availableSlots || 0),
    port: item.port || '',
    memoryUsagePercent: item.memoryUsagePercent ?? null,
    diskFreeGB: item.diskFreeGB ?? null,
    abnormal: item.abnormal === true,
    abnormalReason: item.abnormalReason || '',
    abnormalSince: item.abnormalSince || '',
    lastEventAt: item.lastEventAt || '',
    occupant: item.occupant || null,
    occupancyLabel: item.occupancyLabel || ''
  }]))
  // 兼容旧服务端未返回 deviceCount 的情况；只在没有权威统计值时使用当前结果集兜底。
  devices.value.forEach(item => {
    if (!item.containerNumber) return
    const group = groups.get(item.containerNumber)
    if (group && !group.countAuthoritative) {
      group.count = (group.count || 0) + 1
    } else if (!group) {
      groups.set(item.containerNumber, { name: item.containerNumber, provider: item.provider || '', count: 1, countAuthoritative: false, wsStatusCounts: {}, updatedAt: '', proxyGroups: [], onlineCount: 0, onlineLimit: 0, availableSlots: 0, port: '', memoryUsagePercent: null, diskFreeGB: null, abnormal: false, abnormalReason: '', abnormalSince: '', lastEventAt: '', occupant: null, occupancyLabel: '' })
    }
  })
  groups.forEach(group => { if (group.count == null) group.count = 0 })
  return [...groups.values()]
})
const allContainerSummary = computed(() => containerGroups.value.reduce((summary, item) => ({
  count: summary.count + Number(item.count || 0),
  wsStatusCounts: mergeWSStatusCounts(summary.wsStatusCounts, item.wsStatusCounts),
  updatedAt: !summary.updatedAt || (item.updatedAt && new Date(item.updatedAt) > new Date(summary.updatedAt)) ? item.updatedAt : summary.updatedAt,
  onlineCount: summary.onlineCount + Number(item.onlineCount || 0),
  onlineLimit: summary.onlineLimit + Number(item.onlineLimit || 0),
  availableSlots: summary.availableSlots + Number(item.availableSlots || 0)
}), { count: 0, wsStatusCounts: {}, updatedAt: '', onlineCount: 0, onlineLimit: 0, availableSlots: 0 }))
const allContainerMetrics = computed(() => {
  let memorySum = 0; let memoryCount = 0; let diskSum = 0; let diskCount = 0
  containerGroups.value.forEach(item => {
    if (item.memoryUsagePercent != null) { memorySum += Number(item.memoryUsagePercent); memoryCount += 1 }
    if (item.diskFreeGB != null) { diskSum += Number(item.diskFreeGB); diskCount += 1 }
  })
  return {
    memory: memoryCount ? `${(memorySum / memoryCount).toFixed(1)}%` : '-',
    disk: diskCount ? `${diskSum.toFixed(1)} GB` : '-'
  }
})
const providerGroups = computed(() => { const groups = new Map(); containerGroups.value.forEach(item => { const name = item.provider || '未配置 Provider'; if (!groups.has(name)) groups.set(name, []); groups.get(name).push(item) }); return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, providerContainers]) => ({ name, containers: providerContainers.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) })) })
const isProviderExpanded = name => !collapsedProviders.value.has(name)
const toggleProvider = name => { const next = new Set(collapsedProviders.value); if (next.has(name)) next.delete(name); else next.add(name); collapsedProviders.value = next }
const containerByNumber = number => containers.value.find(item => item.containerNumber === number) || containerGroups.value.find(item => item.name === number)
const createCapacity = item => Math.max(0, Number(item.availableSlots || 0))
const dateFromValue = value => {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number' || /^\d+$/.test(String(value).trim())) {
    const timestamp = Number(value)
    if (!Number.isFinite(timestamp) || timestamp <= 0) return null
    return new Date(timestamp > 1_000_000_000_000 ? timestamp : timestamp * 1000)
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}
const formatDateTime = value => { const date = dateFromValue(value); return date ? date.toLocaleString('zh-CN', { hour12: false }) : '-' }
const muteCountdown = value => {
  const end = dateFromValue(value)?.getTime() || 0
  const remaining = end - countdownNow.value
  if (!Number.isFinite(end)) return ''
  if (remaining <= 0) return '已结束'
  const totalSeconds = Math.ceil(remaining / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (days > 0) return `剩余 ${days}天 ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return `剩余 ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}
const environmentStatusLabel = status => ({ not_started: '未开始', checking: '检测中', valid: '有效', invalid: '无效' }[status] || '未开始')
const environmentStatusType = status => ({ not_started: 'info', checking: 'warning', valid: 'success', invalid: 'danger' }[status] || 'info')
const normalizeRuntimeStatus = status => String(status || '').trim().toLowerCase()
const deviceStatusLabel = status => ({ online: '已开机', offline: '已关机', starting: '开机中', stopping: '关机中' }[normalizeRuntimeStatus(status)] || '未知')
const agentStatusLabel = status => ({ online: '在线', offline: '离线' }[normalizeRuntimeStatus(status)] || '未知')
const wsStatusLabel = status => ({ unregistered: '未注册', registering: '注册中', birthday_select: '选择生日', parental_link: '家长关联', normal: '正常', registered: '正常', logout: '登出', banned: '封禁', pending_review: '待审核', in_review: '审核中', muted: '禁言', appealing: '申诉中', abnormal: '异常' }[status] || status || '-')
const webAccountStatusLabel = status => ({ online: '在线', logging: '登录中', offline: '离线', muted: '禁言', unlinked: '解绑', banned: '封禁' }[status] || '离线')
const webAccountStatusType = status => ({ online: 'success', logging: 'warning', offline: 'info', muted: 'warning', unlinked: 'info', banned: 'danger' }[status] || 'info')
const wsStatusTooltip = row => {
  const status = String(row?.wsStatus || '').trim().toLowerCase()
  const timeMap = {
    logout: { label: '登出时间', value: row?.logoutAt },
    logged_out: { label: '登出时间', value: row?.logoutAt },
    banned: { label: '封禁时间', value: row?.bannedAt },
    pending_review: { label: '封禁时间', value: row?.bannedAt },
    in_review: { label: '封禁时间', value: row?.bannedAt },
    muted: { label: '禁言时间', value: row?.mutedAt }
  }
  const info = timeMap[status]
  return info ? `${info.label}：${formatDateTime(info.value)}` : ''
}
const wsExceptionsVisible = ref(false)
const wsExceptionsLoading = ref(false)
const wsExceptionsError = ref('')
const wsExceptionDevice = ref(null)
const wsExceptionRecords = ref([])
let wsExceptionsRequest = 0
const wsExceptionCount = row => Number(row.logoutCount || 0) + Number(row.mutedCount || 0) + Number(row.bannedCount || 0)
const openWSExceptions = async row => {
  const request = ++wsExceptionsRequest
  wsExceptionDevice.value = row
  wsExceptionRecords.value = []
  wsExceptionsError.value = ''
  wsExceptionsLoading.value = true
  wsExceptionsVisible.value = true
  try {
    const res = await api.get(`/devices/${row.id}/ws-exceptions`)
    if (request === wsExceptionsRequest) wsExceptionRecords.value = res.data || []
  } catch (error) {
    if (request === wsExceptionsRequest) wsExceptionsError.value = error.message || '获取 WS 异常记录失败'
  } finally {
    if (request === wsExceptionsRequest) wsExceptionsLoading.value = false
  }
}
const matchWSStatusType = status => ({
  normal: 'success', registered: 'success', registering: 'primary', birthday_select: 'primary', parental_link: 'primary', banned: 'danger', pending_review: 'danger', in_review: 'danger',
  muted: 'warning', appealing: 'warning', logout: 'warning', abnormal: 'danger'
}[status] || 'info')
const deviceRowClassName = ({ row }) => `ws-row-${row?.wsStatus || 'unknown'}`

const updateOperationColumnWidth = () => {
  const cells = devicesTableRef.value?.$el?.querySelectorAll('.device-operation-column .cell') || []
  let width = 180
  cells.forEach(cell => {
    const buttons = [...cell.querySelectorAll('.el-button')]
    const buttonWidth = buttons.reduce((total, button) => total + button.getBoundingClientRect().width, 0)
    width = Math.max(width, Math.ceil(buttonWidth + Math.max(0, buttons.length - 1) * 8 + 24))
  })
  operationColumnWidth.value = width
}
const fetchProviderStatus = async () => { try { const res = await api.get('/cloudphone/test/status'); providerStatuses.value = Array.isArray(res.data?.providers) ? res.data.providers : [] } catch (e) { providerStatuses.value = [] } }
const matchCountFilterValue = () => String(deviceFilters.matchCount ?? '').trim()
const validateMatchCountFilter = () => {
  const value = matchCountFilterValue()
  if (value && !/^\d+$/.test(value)) {
    ElMessage.warning('互聊搭档数量请输入大于等于 0 的整数')
    return false
  }
  return true
}
const fetchDevices = async (silent = false) => {
  if (!validateMatchCountFilter()) return
  if (!silent) loading.value = true
  try {
    const [res] = await Promise.all([api.get('/devices/list', { params: { ...deviceFilters, matchCount: matchCountFilterValue(), page: devicePage.value, page_size: devicePageSize.value, ...deviceSortParams() } }), fetchProviderStatus()])
    if (!silent) {
      devicesTableRef.value?.clearSelection()
      selectedDevices.value = []
    }
    const selectedIds = silent ? new Set(selectedDevices.value.map(row => row.id)) : null
    devices.value = res.data.data || []
    deviceTotal.value = res.data.total || 0
    await nextTick()
    if (selectedIds?.size) {
      const rowsToSelect = devices.value.filter(row => selectedIds.has(row.id))
      rowsToSelect.forEach(row => devicesTableRef.value?.toggleRowSelection(row, true))
      selectedDevices.value = rowsToSelect
    }
    updateOperationColumnWidth()
  } catch (e) {
    if (!silent) ElMessage.error(e.message || '获取设备失败')
  } finally {
    if (!silent) loading.value = false
  }
}
const queryDevices = () => { devicePage.value = 1; fetchDevices() }
const { handleSortChange: handleDeviceSortChange, sortParams: deviceSortParams } = useListSort(fetchDevices)
const fetchContainers = async (silent = false) => { try { const res = await api.get('/containers/list'); containers.value = res.data || [] } catch (e) { if (!silent) ElMessage.error(e.message || '获取容器失败') } }
const fetchProxyGroups = async () => { try { const res = await api.get('/proxies/groups'); proxyGroups.value = res.data || [] } catch (e) { ElMessage.error(e.message || '获取代理分组失败') } }
const refreshCurrent = () => Promise.all([fetchDevices(), fetchContainers()])
const openStats = () => router.push({ name: 'DeviceStats' })
const selectContainer = value => { deviceFilters.containerNumber = value; devicePage.value = 1; fetchDevices() }
const openCreateDevices = item => { createDeviceForm.containerNumber = item.containerNumber || item.name; createDeviceForm.availableSlots = Math.max(0, Number(item.availableSlots || 0)); createDeviceForm.createLimit = createCapacity(item); createDeviceForm.count = createDeviceForm.createLimit > 0 ? 1 : 0; createDeviceVisible.value = true }
const createDevices = async () => { const count = Number(createDeviceForm.count); if (!createDeviceForm.containerNumber || count < 1 || count > createDeviceForm.createLimit) { ElMessage.warning(`创建数量必须在 1-${createDeviceForm.createLimit} 之间`); return } createDeviceLoading.value = true; try { const res = await api.post(`/containers/${encodeURIComponent(createDeviceForm.containerNumber)}/devices`, { count }); ElMessage.success(`已提交创建设备请求（${res.data?.count || count} 台）`); createDeviceVisible.value = false; await fetchContainers(); await fetchDevices() } catch (e) { ElMessage.error(e.message || '创建设备失败') } finally { createDeviceLoading.value = false } }
const openEditContainer = async item => { const number = item.containerNumber || item.name; editingContainer.value = { ...item, containerNumber: number }; editForm.proxyGroup = item.proxyGroups?.[0] || containerByNumber(number)?.proxyGroups?.[0] || ''; editForm.port = item.port || containerByNumber(number)?.port || ''; await fetchProxyGroups(); editVisible.value = true }
const updateContainer = async () => { if (!editingContainer.value?.containerNumber || !editForm.proxyGroup) { ElMessage.warning('请选择代理分组'); return } editLoading.value = true; try { const number = editingContainer.value.containerNumber; const res = await api.put(`/containers/${encodeURIComponent(number)}`, { proxyGroups: [editForm.proxyGroup], port: editForm.port }); ElMessage.success(`容器 ${number} 已更新，已重新分配 ${res.data?.assigned || 0} 个账号代理、${res.data?.devices || 0} 台设备代理`); editVisible.value = false; await fetchContainers(); await fetchDevices() } catch (e) { ElMessage.error(e.message || '更新容器失败') } finally { editLoading.value = false } }
const deleteContainer = async item => { const number = item.containerNumber || item.name; if (item.count > 0) { ElMessage.warning(`容器 ${number} 仍有 ${item.count} 台云手机，不能删除`); return } try { await ElMessageBox.confirm(`确定删除空容器 ${number} 吗？此操作只删除容器配置，不会删除云手机。`, '删除容器', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }); await api.delete(`/containers/${encodeURIComponent(number)}`); ElMessage.success(`容器 ${number} 已删除`); if (deviceFilters.containerNumber === number) deviceFilters.containerNumber = ''; await fetchContainers(); await fetchDevices() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除容器失败') } }
const switchContainerIP = async item => { const number = item.containerNumber || item.name; if (!number || switchingContainerIP.value) return; try { const { value } = await ElMessageBox.prompt(`请输入容器 ${number} 切换IP后的端口`, '切换IP', { confirmButtonText: '下发切换', cancelButtonText: '取消', inputValue: item.port || '', inputPlaceholder: '请输入端口', inputValidator: value => String(value || '').trim() ? true : '请输入端口' }); const port = String(value || '').trim(); switchingContainerIP.value = number; await api.post(`/containers/${encodeURIComponent(number)}/switch-ip`, { port }); ElMessage.success('切换IP命令已下发'); await fetchContainers(true) } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(getErrorMessage(e, '切换IP失败')) } finally { switchingContainerIP.value = '' } }
const togglePower = async row => { try { await api.put(`/devices/${row.id}/power`, null, { params: { status: normalizeRuntimeStatus(row.deviceStatus) === 'online' ? 'offline' : 'online' } }); ElMessage.success('设备命令已发布'); fetchDevices(); fetchContainers(true) } catch (e) { ElMessage.error(getErrorMessage(e, '发布设备命令失败')); fetchContainers(true) } }
const canSendMessage = row => Boolean(row.wsNumber && normalizeRuntimeStatus(row.deviceStatus) === 'online' && normalizeRuntimeStatus(row.agentStatus) === 'online')
const canWebLink = row => Boolean(normalizeRuntimeStatus(row.deviceStatus) === 'online' && row.environmentStatus === 'valid' && ['normal', 'registered'].includes(row.wsStatus) && row.wsNumber && row.webStatus !== 'linked')
const webLinkDisabledReason = row => { if (normalizeRuntimeStatus(row.deviceStatus) !== 'online') return '设备必须处于开机状态'; if (row.environmentStatus !== 'valid') return '环境检测有效后才能网页登录'; if (!['normal', 'registered'].includes(row.wsStatus) || !row.wsNumber) return 'WS 状态必须为正常且已有 WS 号码'; return '' }
const canWebOnline = row => row.webStatus === 'linked' && row.webAccountStatus === 'offline' && Boolean(row.wsNumber)
const canWebOffline = row => row.webStatus === 'linked' && ['online', 'muted'].includes(row.webAccountStatus) && Boolean(row.wsNumber)
const canWebMessage = row => row.webStatus === 'linked' && row.webAccountStatus === 'online' && Boolean(row.wsNumber)
const webLinkTitle = computed(() => webLinkMode.value === 'qr' ? '二维码登录' : '匹配码登录')
const webLinkStatusText = computed(() => ({
  loading: webLinkMode.value === 'qr' ? '正在请求二维码...' : '正在请求匹配码...',
  waiting: webLinkMode.value === 'qr' ? '等待云手机扫码登录' : '等待云手机输入配对码',
  success: '网页关联成功',
  timeout: '登录请求已超时',
  cancelled: '已手动取消登录',
  error: '登录请求失败',
}[webLinkState.value] || ''))
const formatWebLinkCountdown = seconds => {
  if (seconds === null || seconds === undefined) return '--:--'
  const total = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
const webLinkEventTime = () => { const now = new Date(); return [now.getHours(), now.getMinutes(), now.getSeconds()].map(value => String(value).padStart(2, '0')).join(':') }
const addWebLinkEvent = (message, type = 'info') => { webLinkEvents.value.push({ time: webLinkEventTime(), message, type }) }
const clearWebLinkTimers = () => {
  if (webLinkTimer) { window.clearInterval(webLinkTimer); webLinkTimer = null }
  if (webLinkPollTimer) { window.clearInterval(webLinkPollTimer); webLinkPollTimer = null }
  webLinkPolling = false
}
const disposeWebLinkDialog = () => { clearWebLinkTimers(); webLinkVisible.value = false }
const startWebLinkTimers = () => {
  clearWebLinkTimers()
  const updateRemaining = () => { webLinkRemaining.value = Math.max(0, Math.ceil((webLinkExpireAt - Date.now()) / 1000)) }
  updateRemaining()
  webLinkTimer = window.setInterval(() => {
    updateRemaining()
    if (webLinkRemaining.value > 0 || !webLinkRunning.value) return
    webLinkRunning.value = false
    webLinkState.value = 'timeout'
    addWebLinkEvent('2 分钟已到，登录请求超时', 'warning')
    clearWebLinkTimers()
    const deviceID = webLinkDevice.value?.id
    if (deviceID) api.post(`/devices/${encodeURIComponent(deviceID)}/web-link/cancel`).catch(() => {})
    fetchDevices(true)
  }, 500)
  webLinkPollTimer = window.setInterval(async () => {
    if (webLinkPolling || !webLinkRunning.value || !webLinkDevice.value) return
    webLinkPolling = true
    try {
      const res = await api.get('/devices/list', { params: { serialNumber: webLinkDevice.value.serialNumber, page: 1, page_size: 1 } })
      const device = res.data?.data?.[0]
      if (device?.webStatus === 'linked') {
        webLinkRunning.value = false
        webLinkState.value = 'success'
        webLinkRemaining.value = 0
        addWebLinkEvent('检测到网页已关联，登录成功', 'success')
        clearWebLinkTimers()
        ElMessage.success('网页关联成功')
        await fetchDevices(true)
      }
    } catch (e) {
      // 状态轮询失败不打断登录流程，下一轮继续。
    } finally { webLinkPolling = false }
  }, 2000)
}
const openWebLink = async (mode, row) => {
  if (!canWebLink(row)) { ElMessage.warning(webLinkDisabledReason(row)); return }
  clearWebLinkTimers()
  webLinkMode.value = mode
  webLinkDevice.value = row
  webLinkCode.value = ''
  webLinkQRCode.value = ''
  webLinkEvents.value = []
  webLinkRunning.value = false
  webLinkCancelling.value = false
  webLinkExpireAt = 0
  webLinkRemaining.value = null
  webLinkState.value = 'loading'
  webLinkVisible.value = true
  addWebLinkEvent(mode === 'qr' ? '开始请求二维码' : '开始请求匹配码')
  try {
    const res = mode === 'qr'
      ? await api.post(`/devices/${encodeURIComponent(row.id)}/web-link/qr`)
      : await api.post(`/devices/${encodeURIComponent(row.id)}/web-link`)
    const reused = Boolean(res.data?.reused)
    const serverExpiresAt = res.data?.expiresAt ? new Date(res.data.expiresAt).getTime() : NaN
    webLinkExpireAt = reused && Number.isFinite(serverExpiresAt) ? serverExpiresAt : Date.now() + 2 * 60 * 1000
    if (mode === 'qr') {
      webLinkQRCode.value = res.data?.qrCode || ''
      addWebLinkEvent(reused ? '继续使用已生成的二维码，无需重新获取' : '二维码已生成并下发到云手机，请在云手机或此处扫码', 'info')
    } else {
      webLinkCode.value = res.data?.pairingCode || ''
      if (webLinkCode.value) addWebLinkEvent(`${reused ? '继续使用已生成的配对码' : '配对码已生成'}：${webLinkCode.value}`, 'success')
      if (!reused) addWebLinkEvent('配对码已下发到云手机，请在云手机中输入', 'info')
    }
    webLinkRunning.value = true
    webLinkState.value = 'waiting'
    addWebLinkEvent('等待云手机完成登录，2 分钟内有效', 'info')
    startWebLinkTimers()
    await fetchDevices(true)
  } catch (e) {
    webLinkRunning.value = false
    webLinkState.value = 'error'
    webLinkRemaining.value = null
    const message = getErrorMessage(e, mode === 'qr' ? '二维码登录失败' : '匹配码登录失败')
    addWebLinkEvent(`请求失败：${message}`, 'error')
    ElMessage.error(message)
  }
}
const webLink = row => openWebLink('code', row)
const webLinkQR = row => openWebLink('qr', row)
const cancelWebLink = async () => {
  if (!webLinkDevice.value || webLinkCancelling.value) return
  webLinkCancelling.value = true
  try {
    await api.post(`/devices/${encodeURIComponent(webLinkDevice.value.id)}/web-link/cancel`)
    webLinkRunning.value = false
    webLinkState.value = 'cancelled'
    webLinkRemaining.value = 0
    addWebLinkEvent('已手动取消登录', 'warning')
    clearWebLinkTimers()
    ElMessage.info('已取消登录')
    await fetchDevices(true)
  } catch (e) {
    const message = getErrorMessage(e, '取消登录失败')
    addWebLinkEvent(`取消失败：${message}`, 'error')
    ElMessage.error(message)
  } finally {
    webLinkCancelling.value = false
  }
}
const webAccountOnline = async ids => {
  if (!ids?.length) { ElMessage.warning('没有可网页上线的设备'); return }
  try {
    const res = await api.post('/devices/web-account/online', { deviceIds: ids })
    const queued = Number(res.data?.queued || 0)
    const skipped = Number(res.data?.skipped || 0)
    if (queued > 0) ElMessage.success(`已提交网页上线请求 ${queued} 台${skipped > 0 ? `，跳过 ${skipped} 台` : ''}`)
    else ElMessage.warning(`没有可网页上线的设备${skipped > 0 ? `（跳过 ${skipped} 台）` : ''}`)
    await fetchDevices(true)
  } catch (e) {
    ElMessage.error(getErrorMessage(e, '网页上线失败'))
  }
}
const webAccountOffline = async ids => {
  if (!ids?.length) { ElMessage.warning('没有可网页下线的设备'); return }
  try {
    const res = await api.post('/devices/web-account/offline', { deviceIds: ids })
    const queued = Number(res.data?.queued || 0)
    const skipped = Number(res.data?.skipped || 0)
    if (queued > 0) ElMessage.success(`已提交网页下线请求 ${queued} 台${skipped > 0 ? `，跳过 ${skipped} 台` : ''}`)
    else ElMessage.warning(`没有可网页下线的设备${skipped > 0 ? `（跳过 ${skipped} 台）` : ''}`)
    await fetchDevices(true)
  } catch (e) {
    ElMessage.error(getErrorMessage(e, '网页下线失败'))
  }
}
const handleBatchWebAction = command => {
  if (command === 'online') return webAccountOnline(selectedWebOnlineDevices.value.map(item => item.id))
  if (command === 'offline') return webAccountOffline(selectedWebOfflineDevices.value.map(item => item.id))
}
const readFileAsDataURL = file => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result || ''))
  reader.onerror = () => reject(new Error('读取图片失败'))
  reader.readAsDataURL(file)
})
const extractClipboardImageFile = event => {
  const items = event?.clipboardData?.items || []
  for (const item of items) {
    if (!String(item.type || '').startsWith('image/')) continue
    const file = item.getAsFile()
    if (file) return file
  }
  return null
}
const processOfficialQRFile = async file => {
  if (!file || !officialQRDevice.value?.id || officialQRUploading.value) return
  if (!['image/png', 'image/jpeg', 'image/jpg', 'image/gif'].includes(file.type)) {
    officialQRError.value = '请粘贴 PNG / JPG / JPEG 格式的二维码截图'
    officialQRResult.value = ''
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    officialQRError.value = '二维码截图不能超过 10MB'
    officialQRResult.value = ''
    return
  }
  officialQRUploading.value = true
  officialQRError.value = ''
  officialQRResult.value = ''
  try {
    const image = await readFileAsDataURL(file)
    const res = await api.post(`/devices/${encodeURIComponent(officialQRDevice.value.id)}/official-qr-login`, { image })
    officialQRResult.value = res.data?.qrCode || '已下发'
    ElMessage.success('二维码识别成功并已下发到云手机')
  } catch (e) {
    officialQRError.value = getErrorMessage(e, '识别或下发官方二维码失败')
  } finally {
    officialQRUploading.value = false
  }
}
const handleOfficialQRWindowPaste = event => {
  if (!officialQRVisible.value) return
  const file = extractClipboardImageFile(event)
  if (!file) return
  event.preventDefault()
  processOfficialQRFile(file)
}
const handleOfficialQRFileInput = event => {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file) processOfficialQRFile(file)
}
const openOfficialQR = row => {
  if (!canWebLink(row)) { ElMessage.warning(webLinkDisabledReason(row)); return }
  officialQRDevice.value = row
  officialQRError.value = ''
  officialQRResult.value = ''
  officialQRUploading.value = false
  officialQRVisible.value = true
  nextTick(() => officialQRPasteRef.value?.focus())
}
const handleWebAction = (command, row) => {
  if (command === 'webLink') return webLink(row)
  if (command === 'webLinkQR') return webLinkQR(row)
  if (command === 'officialQR') return openOfficialQR(row)
  if (command === 'webOnline') return webAccountOnline([row.id])
  if (command === 'webOffline') return webAccountOffline([row.id])
  if (command === 'webMessage') return openWebMessage(row)
}
const openWebMessage = async row => {
  if (!canWebMessage(row)) { ElMessage.warning('只有网页已关联且网页账号在线的设备可以发送网页消息'); return }
  webMessageDevice.value = row
  webMessageTemplateId.value = ''
  Object.assign(webMessageForm, { receiverNumber: '', messageType: 'text', content: '', linkTitle: '', linkBody: '', linkUrl: '', linkImage: '', linkButton: '查看详情' })
  webMessageVisible.value = true
  if (!webMessageTemplates.value.length) {
    try {
      const res = await api.get('/message-templates')
      webMessageTemplates.value = res.data || []
    } catch (e) { /* ignore template load failure */ }
  }
}
const applyWebMessageTemplate = id => {
  const tpl = webMessageTemplates.value.find(item => item.id === id)
  if (!tpl) return
  Object.assign(webMessageForm, { linkTitle: tpl.title || '', linkBody: tpl.body || '', linkUrl: tpl.url || '', linkImage: tpl.image || '', linkButton: tpl.button || '查看详情' })
  ElMessage.success('已应用链接模板')
}
const sendWebMessage = async () => {
  if (!webMessageDevice.value) return
  if (!webMessageForm.receiverNumber.trim()) { ElMessage.warning('请输入接收号码'); return }
  if (webMessageForm.messageType === 'text' && !webMessageForm.content.trim()) { ElMessage.warning('请输入消息内容'); return }
  if (webMessageForm.messageType === 'link' && (!webMessageForm.linkBody.trim() || !webMessageForm.linkUrl.trim())) { ElMessage.warning('请输入链接描述和链接地址'); return }
  webMessageLoading.value = true
  try {
    const payload = {
      account: webMessageDevice.value.wsNumber,
      to: webMessageForm.receiverNumber.trim(),
      type: webMessageForm.messageType,
      content: webMessageForm.messageType === 'text' ? webMessageForm.content.trim() : '',
    }
    if (webMessageForm.messageType === 'link') {
      Object.assign(payload, {
        title: webMessageForm.linkTitle.trim(),
        body: webMessageForm.linkBody.trim(),
        imageUrl: webMessageForm.linkImage.trim(),
        buttonText: webMessageForm.linkButton.trim() || '查看详情',
        buttonUrl: webMessageForm.linkUrl.trim(),
      })
    }
    await api.post('/whatsapp/messages/send', payload)
    ElMessage.success('网页消息发送成功')
    webMessageVisible.value = false
  } catch (e) {
    ElMessage.error(getErrorMessage(e, '网页消息发送失败'))
  } finally {
    webMessageLoading.value = false
  }
}
const canDeleteDevice = row => ['banned', 'pending_review', 'in_review', 'unregistered', 'logout'].includes(row.wsStatus)
const selectedScreenDevices = computed(() => selectedDevices.value.filter(row => normalizeRuntimeStatus(row.deviceStatus) === 'online'))
const selectedWebOnlineDevices = computed(() => selectedDevices.value.filter(canWebOnline))
const selectedWebOfflineDevices = computed(() => selectedDevices.value.filter(canWebOffline))
const screenWindows = new Map()
const openScreenWindow = row => {
  if (!row?.id) return false
  const existing = screenWindows.get(row.id)
  if (existing && !existing.closed) {
    existing.focus()
    return true
  }
  screenWindows.delete(row.id)
  const href = router.resolve({ name: 'DeviceScreen', params: { id: row.id }, query: { serial: row.serialNumber || '' } }).href
  const features = 'popup=yes,width=600,height=900,resizable=yes,scrollbars=yes,location=no,toolbar=no,menubar=no,status=no'
  const screenDetails = requestScreenDetails()
  const opened = window.open(href, `geekws-screen-${row.id}`, features)
  if (!opened) return false
  screenWindows.set(row.id, opened)
  opened.focus()
  moveScreenWindowToOtherDisplay(opened, screenDetails)
  return true
}
const openSelectedScreens = () => {
  const rows = selectedScreenDevices.value
  if (!rows.length) {
    ElMessage.warning('请选择已开机的设备')
    return
  }
  const opened = rows.filter(row => openScreenWindow(row)).length
  if (opened < rows.length) ElMessage.warning(`已打开 ${opened} 个画面窗口，另有 ${rows.length - opened} 个被浏览器阻止，请允许本站弹出窗口后重试`)
}
const handleDeviceAction = (command, row) => {
  if (command === 'screen') {
    if (!openScreenWindow(row)) ElMessage.warning('浏览器阻止了画面窗口，请允许本站弹出窗口后重试')
    return
  }
  if (command === 'webLink') return webLink(row)
  if (command === 'webLinkQR') return webLinkQR(row)
  if (command === 'twoFactor') return setTwoFactor(row)
  if (command === 'syncContacts') return openSyncContacts(row)
  if (command === 'delete') return deleteDevice(row)
}
const setTwoFactor = async row => {
  if (!canSendMessage(row)) { ElMessage.warning('请确保设备已开机、适配器在线并已绑定 WhatsApp 号码'); return }
  try {
    await ElMessageBox.confirm(`确定为设备 ${row.serialNumber} 设置两步认证吗？密码由系统随机生成，并在云手机确认成功后记录。`, '设置两步认证', { type: 'warning', confirmButtonText: '下发设置', cancelButtonText: '取消' })
    await api.post(`/devices/${encodeURIComponent(row.id)}/two-factor`)
    ElMessage.success('两步认证命令已发布，等待云手机异步确认')
    await fetchDevices()
  } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '设置两步认证失败') }
}
const openSyncContacts = row => { contactsDevice.value = row; contactsForm.numbers = ''; contactsVisible.value = true }
const parseContactsNumbers = () => {
  const text = contactsForm.numbers.trim()
  if (!text) return []
  if (text.startsWith('[')) {
    try {
      const list = JSON.parse(text)
      if (Array.isArray(list)) return list.map(item => String(item).trim()).filter(Boolean)
    } catch (_) {}
  }
  return text.split(/[\s,，;；]+/).map(item => item.trim()).filter(Boolean)
}
const syncContacts = async () => {
  if (!contactsDevice.value?.id) return
  if (!canSendMessage(contactsDevice.value)) { ElMessage.warning('请确保设备已开机、适配器在线并已绑定 WhatsApp 号码'); return }
  const numbers = parseContactsNumbers()
  if (!numbers.length) { ElMessage.warning('请输入号码列表'); return }
  contactsLoading.value = true
  try {
    const res = await api.post(`/devices/${encodeURIComponent(contactsDevice.value.id)}/sync-contacts`, { numbers })
    ElMessage.success(`同步联系人命令已下发，共 ${res.data?.count || numbers.length} 个号码`)
    contactsVisible.value = false
    await fetchDevices()
  } catch (e) {
    ElMessage.error(getErrorMessage(e, '同步联系人失败'))
  } finally {
    contactsLoading.value = false
  }
}
const appealDevice = async row => {
  try {
    await ElMessageBox.confirm(`确定向云手机下发设备 ${row.serialNumber} 的申诉命令吗？申诉结果将由云手机异步回传。`, '申诉云手机', { type: 'warning', confirmButtonText: '下发申诉', cancelButtonText: '取消' })
    await api.post(`/devices/${encodeURIComponent(row.id)}/appeal`)
    ElMessage.success('申诉命令已发布，等待云手机异步回传')
    await fetchDevices()
  } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '申诉云手机失败') }
}
const deleteDevice = async row => {
  if (!canDeleteDevice(row)) { ElMessage.warning('仅封禁、待审核、审核中、未注册或登出设备可以删除'); return }
  try {
    await ElMessageBox.confirm(`确定向云手机下发删除设备 ${row.serialNumber} 的命令吗？删除结果将由云手机异步回传。`, '删除云手机', { type: 'warning', confirmButtonText: '下发删除', cancelButtonText: '取消' })
    await api.delete(`/devices/${encodeURIComponent(row.id)}`)
    ElMessage.success('删除命令已发布，等待云手机异步确认')
    await fetchDevices()
  } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除云手机失败') }
}
const openMessage = row => { messageDevice.value = row; messageForm.receiverNumber = ''; messageForm.content = ''; messageWaitCancelled.value = false; messageVisible.value = true }
const matchPartnerDevice = record => ({ id: record.partnerDeviceId, provider: record.partnerProvider, serialNumber: record.partnerSerialNumber, containerNumber: record.partnerContainerNumber, wsNumber: record.partner, wsStatus: record.partnerWsStatus, environmentStatus: record.partnerEnvironmentStatus, deviceStatus: record.partnerDeviceStatus })
const canSendMatchMessage = (record, reply) => { const sender = reply ? matchPartnerDevice(record) : matchDevice.value; const receiver = reply ? matchDevice.value : matchPartnerDevice(record); return Boolean(sender?.id && receiver?.wsNumber && sender.wsNumber && sender.deviceStatus === 'online' && sender.environmentStatus === 'valid' && ['normal', 'registered'].includes(sender.wsStatus) && receiver.deviceStatus === 'online' && receiver.environmentStatus === 'valid' && ['normal', 'registered'].includes(receiver.wsStatus)) }
const openMatchMessage = (record, reply) => { const sender = reply ? matchPartnerDevice(record) : matchDevice.value; const receiver = reply ? matchDevice.value : matchPartnerDevice(record); messageDevice.value = sender; messageForm.receiverNumber = receiver?.wsNumber || ''; messageForm.content = ''; messageWaitCancelled.value = false; messageVisible.value = true }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const cancelMessageWait = () => { messageWaitCancelled.value = true; messageReceiptCountdown.value = 0; ElMessage.info('已取消等待回执，消息仍可能在云手机侧继续处理') }
const waitForMessageReceipt = async messageId => { for (let i = 0; i < 120; i += 1) { if (messageWaitCancelled.value) return { status: 'cancelled' }; messageReceiptCountdown.value = Math.max(0, 60 - Math.floor(i / 2)); try { const res = await api.get(`/devices/messages/${encodeURIComponent(messageId)}/status`); const receipt = res.data || {}; if (receipt.status === 'sent' || receipt.status === 'failed') return receipt } catch (e) { if (e?.response?.status !== 404) throw e } await sleep(500) } messageReceiptCountdown.value = 0; return { status: 'timeout' } }
const sendMessage = async () => { if (!messageDevice.value || !messageForm.receiverNumber.trim() || !messageForm.content.trim()) { ElMessage.warning('请输入接收号码和消息内容'); return } messageWaitCancelled.value = false; messageLoading.value = true; messageReceiptCountdown.value = 60; try { const res = await api.post(`/devices/${messageDevice.value.id}/message`, { receiverNumber: messageForm.receiverNumber.trim(), content: messageForm.content.trim() }); const messageId = res.data?.messageId; if (!messageId) throw new Error('未获取到消息 ID'); const receipt = await waitForMessageReceipt(messageId); if (receipt.status === 'sent') await ElMessageBox.alert('云手机已确认消息发送成功。', '消息发送结果', { type: 'success', confirmButtonText: '确定' }); else if (receipt.status === 'failed') await ElMessageBox.alert(receipt.errorMessage || receipt.errorCode || '云手机发送失败', '消息发送结果', { type: 'error', confirmButtonText: '确定' }); else if (receipt.status === 'timeout') await ElMessageBox.alert('消息已下发，但 60 秒内未收到云手机回执，请稍后查看设备状态。', '消息发送结果', { type: 'warning', confirmButtonText: '确定' }) } catch (e) { ElMessage.error(e.message || '消息下发失败') } finally { messageLoading.value = false; messageReceiptCountdown.value = 0 } }
const deleteBannedDevices = async () => { try { await ElMessageBox.confirm('确定向所有容器下发删除 WS 状态为封禁、待审核或审核中的云手机命令吗？删除结果将由云手机异步回传。', '批量删除封禁类设备', { type: 'warning', confirmButtonText: '下发删除', cancelButtonText: '取消' }); const res = await api.post('/devices/batch-delete-banned'); ElMessage.success(`已下发 ${res.data?.deviceCount || 0} 台封禁类设备的删除命令`); selectedDevices.value = []; await fetchDevices() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '批量删除封禁类设备失败') } }
const deleteInvalidEnvironmentDevices = async () => { try { await ElMessageBox.confirm('确定向所有容器下发删除环境检测为无效的云手机命令吗？删除结果将由云手机异步回传。', '批量删除无效环境设备', { type: 'warning', confirmButtonText: '下发删除', cancelButtonText: '取消' }); const res = await api.post('/devices/batch-delete-invalid-environment'); ElMessage.success(`已下发 ${res.data?.deviceCount || 0} 台无效环境设备的删除命令`); selectedDevices.value = []; await fetchDevices() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '批量删除无效环境设备失败') } }
const handleBatchDelete = command => { if (command === 'invalid-environment') return deleteInvalidEnvironmentDevices(); return deleteBannedDevices() }
const detailLabel = status => ({ queued: '队列中', in_progress: '进行中', completed: '已完成', failed: '失败' }[status] || status)
const fetchMatchRecords = async () => { if (!matchDevice.value) return; matchLoading.value = true; try { const res = await api.get(`/devices/${encodeURIComponent(matchDevice.value.id)}/match-records`, { params: { page: matchPage.value, page_size: matchPageSize.value, ...matchSortParams() } }); matchRecords.value = res.data?.data || []; matchTotal.value = res.data?.total || 0; matchTotalMatches.value = res.data?.totalMatches || 0; matchUniquePartners.value = res.data?.uniquePartners || 0 } catch (e) { ElMessage.error(e.message || '获取互聊搭档记录失败') } finally { matchLoading.value = false } }
const { handleSortChange: handleMatchSortChange, sortParams: matchSortParams } = useListSort(fetchMatchRecords)
const openMatchRecords = async row => { matchDevice.value = row; matchPage.value = 1; matchTotalMatches.value = 0; matchUniquePartners.value = 0; matchVisible.value = true; await fetchMatchRecords() }
onMounted(async () => {
  window.addEventListener('paste', handleOfficialQRWindowPaste)
  countdownTimer = window.setInterval(() => { countdownNow.value = Date.now() }, 1000)
  await Promise.all([refreshCurrent(), fetchProxyGroups()])
  silentRefreshTimer = window.setInterval(async () => {
    if (silentRefreshing.value || messageLoading.value || createDeviceLoading.value || editLoading.value) return
    silentRefreshing.value = true
    try { await Promise.all([fetchDevices(true), fetchContainers(true)]) } finally { silentRefreshing.value = false }
  }, 5000)
})
onBeforeUnmount(() => { window.removeEventListener('paste', handleOfficialQRWindowPaste); if (silentRefreshTimer) window.clearInterval(silentRefreshTimer); if (countdownTimer) window.clearInterval(countdownTimer); clearWebLinkTimers() })
</script>

<style scoped>
.group-item > b { margin-left:auto; }
.device-table-toolbar { display:flex; align-items:center; justify-content:space-between; min-height:32px; margin-bottom:10px; color:var(--ink,#303133); font-size:14px; font-weight:600; }
.device-table-toolbar-actions { display:flex; align-items:center; gap:10px; }
.web-link-status { display:flex; flex-direction:column; gap:8px; margin-bottom:14px; padding:14px 16px; border:1px solid #e4e9f2; border-radius:10px; background:#f7f9fc; }
.web-link-countdown { color:#409eff; font-size:30px; font-weight:700; line-height:1; letter-spacing:1px; font-variant-numeric:tabular-nums; }
.web-link-countdown.expired { color:#f56c6c; }
.web-link-meta { display:flex; flex-wrap:wrap; gap:16px; color:#606266; font-size:13px; }
.web-link-state { color:#303133; font-size:13px; font-weight:600; }
.web-link-code { display:flex; align-items:center; gap:8px; margin-bottom:14px; padding:10px 14px; border:1px solid #d9e7ff; border-radius:8px; background:#ecf5ff; }
.web-link-code span { color:#606266; font-size:12px; }
.web-link-code b { color:#409eff; font-size:20px; letter-spacing:2px; font-variant-numeric:tabular-nums; }
.web-link-qr { display:flex; flex-direction:column; align-items:center; gap:8px; margin-bottom:14px; padding:14px; border:1px solid #e4e9f2; border-radius:10px; background:#fff; }
.web-link-qr img { width:220px; height:220px; object-fit:contain; }
.web-link-qr .qr-tip { color:#606266; font-size:12px; }
.web-link-log-title { margin-bottom:8px; color:#4d5b74; font-size:13px; font-weight:600; }
.web-link-events { max-height:220px; overflow-y:auto; padding:8px 12px; border:1px solid #e4e9f2; border-radius:8px; background:#fafbfc; }
.web-link-event { display:flex; gap:10px; padding:5px 0; color:#606266; font-size:12px; line-height:1.5; }
.web-link-event .time { flex:0 0 auto; color:#9aa2af; font-variant-numeric:tabular-nums; }
.web-link-event .message { min-width:0; word-break:break-word; }
.web-link-event.success .message { color:#67c23a; }
.web-link-event.warning .message { color:#e6a23c; }
.web-link-event.error .message { color:#f56c6c; }
.official-qr-meta { margin-bottom:12px; color:#606266; font-size:13px; }
.official-qr-paste { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; min-height:180px; padding:20px; border:1px dashed #b8c2cc; border-radius:10px; background:#fafbfc; cursor:pointer; outline:none; }
.official-qr-paste:focus { border-color:#409eff; box-shadow:0 0 0 2px rgba(64,158,255,.12); }
.official-qr-icon { color:#409eff; font-size:34px; }
.official-qr-title { color:#303133; font-size:15px; font-weight:600; }
.official-qr-tip { color:#909399; font-size:12px; text-align:center; line-height:1.5; }
.official-qr-actions { display:flex; justify-content:center; margin:12px 0; }
.official-qr-alert { margin-bottom:10px; }
.official-qr-result { display:flex; flex-direction:column; gap:6px; padding:10px 12px; border:1px solid #e4e9f2; border-radius:8px; background:#f7f9fc; color:#606266; font-size:12px; }
.official-qr-result code { max-height:110px; overflow:auto; padding:8px; border-radius:6px; background:#fff; color:#303133; white-space:pre-wrap; word-break:break-all; }
:global(.dark) .official-qr-meta { color:#c7ccd6; }
:global(.dark) .official-qr-paste { border-color:#4a5568; background:#20242c; }
:global(.dark) .official-qr-title { color:#e5e7eb; }
:global(.dark) .official-qr-result { border-color:#353a45; background:#242933; color:#c7ccd6; }
:global(.dark) .official-qr-result code { background:#20242c; color:#e5e7eb; }
:global(.dark) .web-link-status { border-color:#353a45; background:#242933; }
:global(.dark) .web-link-meta { color:#c7ccd6; }
:global(.dark) .web-link-state { color:#e5e7eb; }
:global(.dark) .web-link-code { border-color:#3b4b6b; background:#202a43; }
:global(.dark) .web-link-qr { border-color:#353a45; background:#fff; }
:global(.dark) .web-link-qr .qr-tip { color:#c7ccd6; }
:global(.dark) .web-link-events { border-color:#353a45; background:#20242c; }
:global(.dark) .web-link-event { color:#c7ccd6; }
.devices-page { min-height:100%; }.page-card { margin-bottom:16px; }.page-toolbar { display:flex; align-items:center; justify-content:space-between; gap:20px; }.page-toolbar h3 { margin:0 0 6px; font-size:18px; }.page-toolbar p { margin:0; color:var(--muted,#9aa2af); font-size:13px; }.provider-status-item { display:inline-flex; align-items:center; gap:4px; margin-left:8px; }.toolbar-actions { display:flex; gap:10px; }.page-tabs { margin-top:12px; }.management-split { display:flex; min-height:520px; }.group-panel { width:220px; flex:0 0 220px; border-right:1px solid var(--line,#e8ebf0); padding-right:14px; }.group-panel-title { display:flex; align-items:center; justify-content:space-between; padding:8px 10px 16px; font-weight:600; color:var(--ink,#303133); }.group-panel-title small { color:var(--muted,#9aa2af); font-size:11px; font-weight:400; }.provider-group { margin-bottom:12px; }.provider-title { display:flex; align-items:center; justify-content:space-between; padding:8px 10px 5px; color:#687083; font-size:12px; font-weight:600; }.provider-title span { display:flex; align-items:center; gap:6px; }.provider-title .el-icon { color:#4f6ff2; }.provider-title b { color:#9aa2af; font-size:11px; }.group-item { width:100%; border:0; background:transparent; display:flex; justify-content:space-between; align-items:center; padding:14px 12px; margin-bottom:6px; border-radius:9px; color:var(--ink,#303133); cursor:pointer; text-align:left; }.group-item-main { display:flex; align-items:center; gap:10px; min-width:0; }.group-item-main strong { display:block; line-height:20px; }.container-capacity { display:block; margin-top:5px; color:var(--muted,#687083); font-size:11px; font-weight:400; white-space:nowrap; }.container-capacity b { margin-left:8px; color:var(--muted,#687083); font-weight:600; }.provider-heartbeat-time { margin-top:2px; color:var(--muted,#9aa2af); font-size:11px; line-height:1.2; }.receipt-countdown { margin: 4px 0 0 90px; color: var(--primary,#409eff); font-size: 13px; }.group-item-side { display:flex; align-items:center; gap:7px; margin-left:8px; }.group-item-side .el-button { padding:3px; }.group-item:hover,.group-item.active { background:var(--primary-light,#ecf5ff); color:#409eff; }.management-main { flex:1; min-width:0; padding-left:18px; }.filters { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:18px; }.filters .el-input { width:180px; }.filters .el-select { width:150px; }.pager { display:flex; justify-content:flex-end; margin-top:18px; }.form-tip { margin-top:6px; color:var(--muted,#9aa2af); font-size:12px; }:global(.dark) .group-panel { border-right-color:#353a45; }:global(.dark) .group-item { color:#e5e7eb; }:global(.dark) .group-item:hover { background:#2a303a; color:#ffffff; }:global(.dark) .group-item.active { background:#dbe8ff; color:#245dcc; }:global(.dark) .group-item.active .container-capacity { color:#4b6fb8; }:global(.dark) .group-panel-title { color:#f3f4f6; }:global(.dark) .provider-title { color:#aeb8c7; }@media(max-width:900px){.page-toolbar{align-items:flex-start;flex-direction:column}.toolbar-actions{width:100%;flex-wrap:wrap}.filters .el-input,.filters .el-select{width:100%}.management-split{display:block}.group-panel{width:auto;border-right:0;border-bottom:1px solid var(--line,#e8ebf0);padding:0 0 12px;margin-bottom:16px}.management-main{padding-left:0}}
 .copy-cell { display:flex; align-items:center; gap:4px; white-space:nowrap; }
 .mute-end-time { display:inline-flex; flex-direction:column; line-height:1.35; }
 .mute-end-time small { color:#e6a23c; font-size:11px; }
 :global(.dark) .mute-end-time small { color:#f3b95f; }
 .copy-cell .el-button { padding:2px; }
 .devices-table :deep(.el-table__body-wrapper td), .devices-table :deep(.el-table__fixed-body-wrapper td) { height:48px; }
 .devices-table :deep(.el-table__body-wrapper .cell), .devices-table :deep(.el-table__fixed-right .cell) { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
 .devices-table :deep(.device-operation-column .cell) { white-space:nowrap; overflow:visible; }
 .match-header { margin-bottom:14px; color:#606266; }
 .match-stats { float:right; color:#606266; }
 .match-stats b { color:#409eff; }
 .group-item { position:relative; justify-content:flex-start; align-items:flex-start; padding-right:76px; }
 .group-item-side { position:absolute; top:9px; right:7px; display:flex; align-items:center; gap:2px; margin-left:0; }
 .group-item-main { align-items:flex-start; }
 .container-capacity b { margin-left:0; }
 .group-panel { width:274px; flex:0 0 274px; padding:14px 12px 14px 0; border-right:1px solid #e5e9f2; background:#f7f9fc; }
 .group-panel-title { margin:0 0 12px; padding:12px 14px; border:1px solid #e0e7f3; border-radius:12px; background:#fff; box-shadow:0 2px 8px rgba(35,58,102,.06); }
 .group-panel-title span { font-size:14px; }
 .all-containers-item { min-height:108px; margin-bottom:14px; padding:15px 14px; border:1px solid #c8d8ff; background:linear-gradient(135deg,#f0f5ff,#e7efff); box-shadow:0 4px 12px rgba(63,103,220,.12); }
 .all-containers-item .group-item-main > .el-icon { color:#3f7cff; font-size:18px; }
 .all-containers-item.active { border-color:#4f7fff; background:linear-gradient(135deg,#e7efff,#dce9ff); color:#245dcc; }
 .provider-group { margin-bottom:12px; padding:8px; border:1px solid #e7ebf3; border-radius:12px; background:#fff; box-shadow:0 1px 5px rgba(35,58,102,.04); }
 .provider-title { width:100%; margin:-1px -1px 8px; padding:8px 10px; border:0; border-radius:8px; background:#f1f4fa; color:#4d5b74; cursor:pointer; text-align:left; }
 .provider-title:hover { background:#e8eefb; }
 .provider-title span { display:flex; align-items:center; gap:6px; }
 .provider-title-right { gap:8px !important; }
 .provider-title b { min-width:22px; padding:2px 7px; border-radius:10px; background:#e5ebf8; color:#5b6b89; text-align:center; }
 .provider-toggle { transition:transform .2s ease; color:#7b879d !important; }
 .provider-group.collapsed .provider-toggle { transform:rotate(-90deg); }
 .provider-group.collapsed .provider-title { margin-bottom:-1px; }
 .provider-containers { display:flex; flex-direction:column; gap:8px; }
 .container-item { margin-bottom:0; padding:12px 76px 12px 12px; border:1px solid #edf0f5; background:#fff; box-shadow:0 1px 4px rgba(35,58,102,.04); }
 .container-item:hover { border-color:#9bb9ff; background:#f7faff; box-shadow:0 3px 8px rgba(63,103,220,.1); }
 .container-item.active { border-color:#4f7fff; background:#edf3ff; box-shadow:0 3px 10px rgba(63,103,220,.14); }
 .container-item .group-item-main > .el-icon { color:#8794aa; }
 .container-item.active .group-item-main > .el-icon { color:#3f7cff; }
 .container-capacity { margin-top:4px; line-height:18px; }
  .container-capacity.container-occupancy { color:#909399; font-weight:600; }
  .container-capacity.container-occupancy.is-occupied { color:#d97706; }
  .container-capacity.container-occupancy.is-abnormal { color:#dc2626; }
  :global(.dark) .container-capacity.container-occupancy { color:#a3aab8; }
  :global(.dark) .container-capacity.container-occupancy.is-occupied { color:#f0b75c; }
  :global(.dark) .container-capacity.container-occupancy.is-abnormal { color:#f87171; }
 .group-item .ws-status-counts { white-space:normal; overflow:visible; }
 .container-capacity b { color:#455676; }
 .group-item-side { top:10px; right:8px; padding:3px; border:1px solid #e7ebf3; border-radius:8px; background:#fafbfd; }
 .group-item-side .el-button { width:22px; height:22px; margin:0; border-radius:6px; }
 .group-item-side .el-button:hover { background:#eaf1ff; }
 :global(.dark) .group-panel { background:#1a1d23; border-color:#353a45; }
 :global(.dark) .group-panel-title, :global(.dark) .provider-group, :global(.dark) .container-item { background:#202329; border-color:#353a45; }
 :global(.dark) .all-containers-item { background:linear-gradient(135deg,#273453,#202a43); border-color:#4d68a7; }
 :global(.dark) .provider-title { background:#292e37; }
 :global(.dark) .container-item.active { background:#303b63; border-color:#6f8fe8; }
 .devices-table :deep(.ws-row-normal > td:not(.device-operation-column)), .devices-table :deep(.ws-row-registered > td:not(.device-operation-column)) { background:#f0f9eb !important; }
 .devices-table :deep(.ws-row-unregistered > td:not(.device-operation-column)) { background:#f4f4f5 !important; }
 .devices-table :deep(.ws-row-registering > td:not(.device-operation-column)) { background:#ecf5ff !important; }
  .devices-table :deep(.ws-row-birthday_select > td:not(.device-operation-column)), .devices-table :deep(.ws-row-parental_link > td:not(.device-operation-column)) { background:#ecf5ff !important; }
 .devices-table :deep(.ws-row-logout > td:not(.device-operation-column)), .devices-table :deep(.ws-row-muted > td:not(.device-operation-column)), .devices-table :deep(.ws-row-appealing > td:not(.device-operation-column)) { background:#fdf6ec !important; }
 .devices-table :deep(.ws-row-banned > td:not(.device-operation-column)), .devices-table :deep(.ws-row-pending_review > td:not(.device-operation-column)), .devices-table :deep(.ws-row-in_review > td:not(.device-operation-column)) { background:#fef0f0 !important; }
 .devices-table :deep(.ws-row-abnormal > td:not(.device-operation-column)) { background:#fef0f0 !important; }
   .devices-table :deep(.ws-row-normal > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-registered > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-unregistered > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-registering > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-logout > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-muted > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-appealing > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-abnormal > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-banned > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-pending_review > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-in_review > td:not(.device-operation-column) .cell) { color:#303133 !important; }
   .devices-table :deep(.ws-row-birthday_select > td:not(.device-operation-column) .cell), .devices-table :deep(.ws-row-parental_link > td:not(.device-operation-column) .cell) { color:#303133 !important; }
 :global(.dark) .devices-table :deep(.ws-row-normal > td:not(.device-operation-column)), :global(.dark) .devices-table :deep(.ws-row-registered > td:not(.device-operation-column)) { background:#22352a !important; }
 :global(.dark) .devices-table :deep(.ws-row-unregistered > td:not(.device-operation-column)) { background:#2b2f35 !important; }
 :global(.dark) .devices-table :deep(.ws-row-registering > td:not(.device-operation-column)) { background:#24334a !important; }
  :global(.dark) .devices-table :deep(.ws-row-birthday_select > td:not(.device-operation-column)), :global(.dark) .devices-table :deep(.ws-row-parental_link > td:not(.device-operation-column)) { background:#24334a !important; }
 :global(.dark) .devices-table :deep(.ws-row-logout > td:not(.device-operation-column)), :global(.dark) .devices-table :deep(.ws-row-muted > td:not(.device-operation-column)), :global(.dark) .devices-table :deep(.ws-row-appealing > td:not(.device-operation-column)) { background:#42351f !important; }
 :global(.dark) .devices-table :deep(.ws-row-banned > td:not(.device-operation-column)), :global(.dark) .devices-table :deep(.ws-row-pending_review > td:not(.device-operation-column)), :global(.dark) .devices-table :deep(.ws-row-in_review > td:not(.device-operation-column)) { background:#42262b !important; }
 :global(.dark) .devices-table :deep(.ws-row-abnormal > td:not(.device-operation-column)) { background:#42262b !important; }
   :global(.dark) .devices-table :deep(.ws-row-normal > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-registered > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-unregistered > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-registering > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-logout > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-muted > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-appealing > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-abnormal > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-banned > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-pending_review > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-in_review > td:not(.device-operation-column) .cell) { color:#e5e7eb !important; }
   :global(.dark) .devices-table :deep(.ws-row-birthday_select > td:not(.device-operation-column) .cell), :global(.dark) .devices-table :deep(.ws-row-parental_link > td:not(.device-operation-column) .cell) { color:#e5e7eb !important; }
 @media(max-width:900px){ .group-panel { width:auto; flex:none; padding:0 0 14px; background:transparent; } }
</style>
