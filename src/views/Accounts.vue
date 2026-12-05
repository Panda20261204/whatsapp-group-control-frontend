<template>
  <div class="accounts">
    <!-- 工具栏 -->
    <div class="toolbar">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;width:100%;">
        <!-- 搜索框 -->
        <el-input v-model="searchKeyword" placeholder="搜索账号" clearable prefix-icon="Search" style="width:200px"
          @input="debounceFetchAccounts" />
        <!-- ✅ 新增：按手机编号筛选，改成 @input 实时搜索 -->
        <el-input v-model="filterPhoneTag" placeholder="手机编号" clearable style="width:120px"
          @input="debounceFetchAccounts" />
        <!-- 状态筛选 -->
        <el-select v-model="filterStatus" placeholder="全部状态" clearable @change="fetchAccounts" style="width:120px">
          <el-option label="全部状态" value="" />
          <el-option label="在线" value="online" />
          <el-option label="正常" value="normal" />
          <el-option label="离线" value="offline" />
          <el-option label="封禁" value="banned" />
          <el-option label="过期" value="expired" />
          <el-option label="登录中" value="logging" />
          <el-option label="请求配对码" value="requesting_pair_code" />
          <el-option label="等待配对码" value="waiting_pair_code" />
        </el-select>
        <el-select v-model="filterIsLogin" placeholder="登录状态" clearable @change="fetchAccounts" style="width:120px">
          <el-option label="全部" value="" />
          <el-option label="已登录" value="true" />
          <el-option label="未登录" value="false" />
        </el-select>
        <el-select v-model="filterGroup" placeholder="全部分组" clearable @change="fetchAccounts" style="width:140px">
          <el-option label="全部分组" value="" />
          <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
            :value="item.name" />
        </el-select>

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <!-- 上线类 -->
          <el-button type="success" plain @click="handleBatchOnline" :disabled="selectedAccounts.length === 0"
            :loading="batchOnlineLoading" size="default">
            <el-icon>
              <Promotion />
            </el-icon> 批量上线
          </el-button>
          <el-button type="success" plain @click="showGroupOnlineDialog = true" size="default">
            <el-icon>
              <Promotion />
            </el-icon> 分组上线
          </el-button>

          <!-- 下线类 -->
          <el-button type="danger" plain @click="handleBatchOffline" :disabled="selectedAccounts.length === 0"
            :loading="batchOfflineLoading" size="default">
            <el-icon>
              <SwitchButton />
            </el-icon> 批量下线
          </el-button>
          <el-button type="danger" plain @click="showGroupOfflineDialog = true" size="default">
            <el-icon>
              <SwitchButton />
            </el-icon> 分组下线
          </el-button>

          <!-- 其他操作 -->
          <el-button type="primary" @click="showBatchAddDialog = true" size="default">
            <el-icon>
              <Plus />
            </el-icon> 批量添加
          </el-button>
          <el-button type="success" @click="showImportDialog = true" size="default">
            <el-icon>
              <Upload />
            </el-icon> 批量导入
          </el-button>
          <el-button type="warning" plain @click="showBatchGroupDialog = true" :disabled="selectedAccounts.length === 0"
            size="default">
            <el-icon>
              <Folder />
            </el-icon> 改分组
          </el-button>
          <el-button type="info" plain @click="showBatchProxyDialog = true" :disabled="selectedAccounts.length === 0"
            size="default">
            <el-icon>
              <Connection />
            </el-icon> 改代理
          </el-button>
          <el-button type="info" plain @click="showGroupProxyDialog = true" size="default">
            <el-icon>
              <Connection />
            </el-icon> 分组改代理
          </el-button>
          <el-button type="primary" plain @click="showBatchProfileDialog = true"
            :disabled="selectedAccounts.length === 0" size="default">
            <el-icon>
              <Edit />
            </el-icon> 批量改资料
          </el-button>
          <el-button type="primary" plain @click="showGroupProfileDialog = true" size="default">
            <el-icon>
              <Edit />
            </el-icon> 分组改资料
          </el-button>
          <el-button type="warning" plain @click="handleBatchExport" :disabled="selectedAccounts.length === 0"
            size="default" v-if="userRole === 1">
            <el-icon>
              <Download />
            </el-icon> 导出
          </el-button>
          <el-button @click="fetchAccounts" size="default">
            <el-icon>
              <Refresh />
            </el-icon> 刷新
          </el-button>

          <el-button type="danger" plain @click="handleClearReconnectQueue" :loading="clearQueueLoading" size="default">
            <el-icon>
              <Delete />
            </el-icon> 清空重连队列
          </el-button>
          <el-button type="danger" @click="handleBatchDelete" :disabled="selectedAccounts.length === 0"
            :loading="batchDeleteLoading" size="default" v-if="userRole === 1 || userRole === 2">
            <el-icon>
              <Delete />
            </el-icon> 批量删除
          </el-button>
        </div>
      </div>
    </div>

    <div class="management-split">
      <aside class="group-panel">
        <div class="group-panel-title"><span>账号分组</span><el-button link type="primary" @click="createAccountGroup"><el-icon><Plus /></el-icon>新建</el-button></div>
        <button class="group-item" :class="{ active: !filterGroup }" @click="selectAccountGroup('')">
          <span><el-icon><Folder /></el-icon>全部账号</span><b>{{ total }}</b>
        </button>
        <button v-for="item in accountGroups" :key="item.name" class="group-item" :class="{ active: filterGroup === item.name }" @click="selectAccountGroup(item.name)">
          <span><el-icon><Folder /></el-icon>{{ item.name || '未分组' }}</span><b>{{ item.count }}</b>
        </button>
      </aside>
      <main class="management-main">
    <!-- 账号分组统计 -->
    <el-card style="margin-bottom:20px">
      <template #header>
        <span>账号分组统计</span>
      </template>
      <div style="display:flex;gap:20px;flex-wrap:wrap">
        <div v-for="item in accountGroups" :key="item.name" class="group-stat">
          <el-tag size="large">
            {{ item.name }}: {{ item.count }} 个
          </el-tag>
        </div>
      </div>
    </el-card>

    <!-- 账号列表 -->
    <el-table :data="accounts" v-loading="loading" border @selection-change="handleSelectionChange" row-key="account"
      @sort-change="handleSortChange">
      <el-table-column type="selection" width="55" />
      <el-table-column prop="account" label="账号" width="140" />
      <el-table-column prop="remark" label="备注" width="200">
        <template #default="{ row }">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div
              style="width: 160px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:12px; color:#666; margin-right: 8px;"
              :title="row.remark || '-'">
              {{ row.remark || '-' }}
            </div>
            <el-button link type="primary" size="small" @click="openRemarkDialog(row)" style="flex-shrink: 0;">
              <el-icon>
                <Edit />
              </el-icon>
            </el-button>
          </div>
        </template>
      </el-table-column>

      <!-- ✅ 标记 -->
      <el-table-column prop="phoneTag" label="标记" width="120" sortable="custom">
        <template #default="{ row }">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div style="font-size:13px; color:#409eff; margin-right: 8px;">
              <span v-if="row.phoneTag || row.positionTag">
                {{ row.phoneTag || '-' }} - {{ row.positionTag || '-' }}
              </span>
              <span v-else style="color:#999;">-</span>
            </div>
            <el-button link type="primary" size="small" @click="openTagDialog(row)" style="flex-shrink: 0;">
              <el-icon>
                <Edit />
              </el-icon>
            </el-button>
          </div>
        </template>
      </el-table-column>

      <!-- ✅ 封禁次数 + 查看历史 -->
      <el-table-column prop="banCount" label="封禁次数" width="130" align="center" sortable="custom">
        <template #default="{ row }">
          <div style="display:flex; align-items:center; justify-content:center; gap:6px;">
            <!-- 封禁次数显示 -->
            <el-tag v-if="row.banCount > 0" type="danger" size="small">{{ row.banCount }}</el-tag>
            <span v-else style="color:#999;">0</span>

            <!-- ✅ 查看按钮（有历史记录时才显示） -->
            <el-popover v-if="row.logoutHistory && row.logoutHistory.length > 0" placement="right" :width="320"
              trigger="click">
              <template #reference>
                <el-button link type="primary" size="small" style="padding: 0;">
                  查看
                </el-button>
              </template>

              <!-- 弹窗内容 -->
              <div style="max-height: 250px; overflow-y: auto; padding-right: 5px;">
                <div style="font-weight: bold; margin-bottom: 8px; font-size: 13px; color: #333;">
                  状态变更历史 (最近{{ row.logoutHistory.length }}条)
                </div>
                <div v-for="(rec, idx) in [...row.logoutHistory].reverse()" :key="idx"
                  style="margin-bottom: 8px; font-size: 13px; border-bottom: 1px dashed #eee; padding-bottom: 6px;">
                  <!-- 判断是不是封禁原因，如果是，文字标红 -->
                  <div :style="{
                    color: rec.reason.includes('封禁') ? '#f56c6c' : '#409eff',
                    fontWeight: rec.reason.includes('封禁') ? 'bold' : 'normal'
                  }">
                    {{ rec.reason }}
                  </div>
                  <div style="color:#999; font-size:12px; margin-top:2px;">
                    {{ formatTime(rec.time) }}
                  </div>
                </div>
              </div>
            </el-popover>
          </div>
        </template>
      </el-table-column>

      <!-- ✅ 类型 -->
      <el-table-column prop="isBusiness" label="类型" width="80" align="center" sortable="custom">
        <template #default="{ row }">
          <el-tag :type="row.isBusiness ? 'warning' : 'info'" size="small">
            {{ row.isBusiness ? '商业' : '个人' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column prop="group" label="账号分组" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="row.group ? 'primary' : 'info'">
            {{ row.group || '未分组' }}
          </el-tag>
        </template>
      </el-table-column>

      <!-- ✅ 联系人 -->
      <el-table-column prop="contactCount" label="联系人" width="90" align="center" sortable="custom">
        <template #default="{ row }">
          <el-tag size="small" type="info">
            {{ row.contactCount || 0 }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column prop="status" label="状态" width="130">
        <template #default="{ row }">
          <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
            <el-tag :type="getStatusType(row.status)" size="small">{{ getStatusText(row.status) }}</el-tag>
            <el-tag v-if="row.status === 'banned' && row.errCode" :type="getErrCodeType(row.errCode)" size="small"
              style="font-size:10px;">
              {{ row.errCode }}
            </el-tag>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="isLogin" label="登录" width="80">
        <template #default="{ row }">
          <el-tag :type="row.isLogin ? 'success' : 'danger'" size="small">
            {{ row.isLogin ? '已登录' : '未登录' }}
          </el-tag>
        </template>
      </el-table-column>

      <!-- ✅ 配对 -->
      <el-table-column prop="chatPairs" label="配对" width="140" align="center" sortable="custom">
        <template #default="{ row }">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <el-tag size="small" type="info">
              {{ row.chatPairs || 0 }}
              <span style="color:#409eff;">({{ (row.chatPairedWith || []).length }})</span>
            </el-tag>
            <el-button link type="primary" size="small" @click="openPairsDialog(row)" style="flex-shrink: 0;">
              查看
            </el-button>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="proxyGroup" label="代理分组" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="row.proxyGroup ? 'primary' : 'info'">
            {{ row.proxyGroup || '未分配' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="proxy" label="代理IP" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.proxy" style="font-size:12px;font-family:monospace;">{{ row.proxy }}</span>
          <span v-else style="color:#999;font-size:12px;">未分配</span>
        </template>
      </el-table-column>
      <el-table-column prop="groupMsgSent" label="群发消息" width="100" align="center">
        <template #default="{ row }">
          <el-tag size="small" type="primary">{{ row.groupMsgSent || 0 }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="groupMsgReceived" label="群收消息" width="100" align="center">
        <template #default="{ row }">
          <el-tag size="small" type="success">{{ row.groupMsgReceived || 0 }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="privateMsgReceived" label="收私聊" width="100" align="center">
        <template #default="{ row }">
          <el-tag size="small" type="info">{{ row.privateMsgReceived || 0 }}</el-tag>
        </template>
      </el-table-column>

      <!-- ✅ 创建时间 -->
      <el-table-column prop="createdAt" label="创建时间" width="160" sortable="custom">
        <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
      </el-table-column>

      <!-- ✅ 状态更新时间 -->
      <el-table-column prop="statusAt" label="状态更新时间" width="160" sortable="custom">
        <template #default="{ row }">{{ formatTime(row.statusAt) }}</template>
      </el-table-column>

      <!-- 操作列 -->
      <el-table-column label="操作" width="280" fixed="right">
        <template #default="{ row }">
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <el-button
              v-if="row.status !== 'online' && row.status !== 'normal' && row.status !== 'logging' && row.status !== 'banned'"
              size="small" type="success" @click="handleOnline(row.account)">
              <el-icon>
                <Promotion />
              </el-icon> 上线
            </el-button>
            <el-button v-else-if="row.status === 'online' || row.status === 'normal'" size="small" type="warning"
              @click="handleOffline(row.account)">
              <el-icon>
                <SwitchButton />
              </el-icon> 下线
            </el-button>
            <el-button v-else-if="row.status === 'logging'" size="small" type="info" disabled>登录中...</el-button>
            <el-button v-else-if="row.status === 'banned'" size="small" type="danger" disabled>已封禁</el-button>

            <el-button size="small" type="primary" @click="showContacts(row.account)">
              <el-icon>
                <User />
              </el-icon> 联系人
            </el-button>

            <el-button size="small" type="info" @click="showQRCode(row)">二维码</el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <!-- 分页 -->
    <div style="margin-top:20px;display:flex;justify-content:flex-end">
      <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]"
        :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchAccounts"
        @current-change="fetchAccounts" />
    </div>

      </main>
    </div>

    <!-- 配对详情弹窗 -->
    <el-dialog v-model="showPairsDialog" :title="`配对详情 - ${pairInfo.account}`" width="750px">
      <div v-loading="pairsLoading">
        <!-- 顶部信息 -->
        <div
          style="margin-bottom: 15px; display: flex; gap: 15px; align-items: center; background: #f5f7fa; padding: 10px 15px; border-radius: 4px; flex-wrap: wrap;">
          <span>
            当前账号标记:
            <el-tag v-if="pairInfo.phoneTag || pairInfo.positionTag" type="success" size="small">
              {{ pairInfo.phoneTag || '-' }} - {{ pairInfo.positionTag || '-' }}
            </el-tag>
            <span v-else style="color:#999;">未设置</span>
          </span>
          <el-divider direction="vertical" />
          <span>发起配对总次数: <strong style="color:#409eff;">{{ pairInfo.totalPairs }}</strong></span>
          <el-divider direction="vertical" />
          <span>配对不同账号数: <strong style="color:#409eff;">{{ pairInfo.pairedList.length }}</strong></span>

          <!-- ✅ 手动操作区域 -->
          <div style="margin-left: auto; display: flex; gap: 10px;">
            <el-button size="small" type="success" @click="showAddPairDialog = true">
              <el-icon>
                <Plus />
              </el-icon> 手动添加
            </el-button>
            <el-button size="small" type="danger" @click="showDeletePairDialog = true">
              <el-icon>
                <Delete />
              </el-icon> 手动删除
            </el-button>
            <el-select v-model="pairFilterLogin" placeholder="筛选登录状态" clearable size="small" style="width: 130px;">
              <el-option label="全部" value="" />
              <el-option label="已登录" value="true" />
              <el-option label="未登录" value="false" />
            </el-select>
          </div>
        </div>

        <!-- 列表 -->
        <el-table :data="filteredPairs" border max-height="500" size="small" stripe>
          <el-table-column type="index" label="#" width="50" align="center" />
          <el-table-column prop="account" label="配对账号" min-width="140">
            <template #default="{ row }">
              <span style="font-family: monospace; font-weight: 500;">{{ row.account }}</span>
            </template>
          </el-table-column>

          <el-table-column label="登录状态" width="100" align="center">
            <template #default="{ row }">
              <el-tag :type="row.isLogin ? 'success' : 'danger'" size="small" effect="plain">
                {{ row.isLogin ? '已登录' : '未登录' }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="对方标记" width="120" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.phoneTag || row.positionTag" type="warning" size="small">
                {{ row.phoneTag || '-' }} - {{ row.positionTag || '-' }}
              </el-tag>
              <span v-else style="color: #999;">-</span>
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="对方备注" min-width="150" show-overflow-tooltip>
            <template #default="{ row }">
              {{ row.remark || '-' }}
            </template>
          </el-table-column>

          <el-table-column label="操作" width="260" align="center">
            <template #default="{ row }">
              <div style="display: flex; gap: 4px; justify-content: center;">
                <el-button size="small" type="primary" plain @click="openSendMsg(row, 'send')">
                  发消息
                </el-button>
                <el-button size="small" type="success" plain @click="openSendMsg(row, 'reply')">
                  回消息
                </el-button>
                <el-button size="small" type="danger" plain @click="handleRemovePair(row)">
                  解除配对
                </el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <template #footer>
        <el-button @click="showPairsDialog = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- ✅ 手动添加配对弹窗 -->
    <el-dialog v-model="showAddPairDialog" title="手动添加配对" width="400px">
      <el-form label-width="80px">
        <el-form-item label="当前账号">
          <span style="font-family: monospace;">{{ pairInfo.account }}</span>
        </el-form-item>
        <el-form-item label="配对号码" required>
          <el-input v-model="addPairForm.peer" placeholder="请输入要强制配对的手机号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddPairDialog = false">取消</el-button>
        <el-button type="primary" :loading="addingPair" @click="handleAddPair">确定添加</el-button>
      </template>
    </el-dialog>

    <!-- ✅ 手动删除配对弹窗 -->
    <el-dialog v-model="showDeletePairDialog" title="手动删除配对" width="400px">
      <el-form label-width="80px">
        <el-form-item label="当前账号">
          <span style="font-family: monospace;">{{ pairInfo.account }}</span>
        </el-form-item>
        <el-form-item label="删除号码" required>
          <el-input v-model="deletePairForm.peer" placeholder="请输入要强行解除配对的手机号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showDeletePairDialog = false">取消</el-button>
        <el-button type="danger" :loading="deletingPair" @click="handleDeletePair">确定删除</el-button>
      </template>
    </el-dialog>

    <!-- ✅ 修改：快捷发消息弹窗 -->
    <el-dialog v-model="showSendMsgDialog"
      :title="sendMsgForm.actionType === 'send' ? `发送消息 - 发给 ${sendMsgForm.to}` : `回消息 - 模拟 ${sendMsgForm.to} 回复`"
      width="500px">
      <el-form label-width="80px">
        <el-form-item label="发送方">
          <span style="font-family: monospace; color: #409eff;">
            {{ sendMsgForm.actionType === 'send' ? pairInfo.account : sendMsgForm.to }}
          </span>
        </el-form-item>
        <el-form-item label="接收方">
          <span style="font-family: monospace; color: #67c23a;">
            {{ sendMsgForm.actionType === 'send' ? sendMsgForm.to : pairInfo.account }}
          </span>
        </el-form-item>
        <el-form-item label="内容">
          <el-input v-model="sendMsgForm.content" type="textarea" :rows="4"
            :placeholder="sendMsgForm.actionType === 'send' ? '请输入要发送的文本内容' : '请输入要模拟对方回复的内容'" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showSendMsgDialog = false">取消</el-button>
        <el-button type="primary" :loading="sendingMsg" @click="handleSendMsg">发送</el-button>
      </template>
    </el-dialog>

    <!-- ✅ 标记编辑弹窗 -->
    <el-dialog v-model="showTagDialog" title="编辑标记" width="400px">
      <el-form label-width="80px">
        <el-form-item label="账号">
          <span style="font-family:monospace;">{{ tagForm.account }}</span>
        </el-form-item>
        <el-form-item label="手机编号">
          <el-input v-model="tagForm.phoneTag" placeholder="如：1" />
        </el-form-item>
        <el-form-item label="位置编号">
          <el-input v-model="tagForm.positionTag" placeholder="如：2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showTagDialog = false">取消</el-button>
        <el-button type="primary" :loading="tagSaving" @click="handleSaveTag">保存</el-button>
      </template>
    </el-dialog>

    <!-- 备注编辑弹窗 -->
    <el-dialog v-model="showRemarkDialog" title="编辑备注" width="500px">
      <el-form label-width="80px">
        <el-form-item label="账号">
          <span style="font-family:monospace;">{{ remarkForm.account }}</span>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="remarkForm.remark" type="textarea" :rows="4" placeholder="请输入备注" maxlength="200"
            show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showRemarkDialog = false">取消</el-button>
        <el-button type="primary" :loading="remarkSaving" @click="handleSaveRemark">保存</el-button>
      </template>
    </el-dialog>

    <!-- 联系人列表弹窗 -->
    <el-dialog v-model="showContactsDialog" :title="`联系人 - ${currentContactAccount}`" width="800px"
      :close-on-click-modal="false">
      <div>
        <div
          style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <span>联系人总数: <el-tag type="info">{{ contactTotal }}</el-tag></span>
          <div style="display:flex;gap:8px;">
            <el-input v-model="contactSearchKeyword" placeholder="搜索手机号" clearable size="small" style="width:200px" />
            <el-button size="small" type="primary" @click="fetchContacts">
              <el-icon>
                <Refresh />
              </el-icon> 刷新
            </el-button>
          </div>
        </div>

        <el-table :data="filteredContacts" border v-loading="contactsLoading" max-height="450" stripe>
          <el-table-column type="index" label="#" width="50" />
          <el-table-column prop="phone" label="手机号" min-width="150">
            <template #default="{ row }">
              <span style="font-family:monospace;">{{ row.phone }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="名称" min-width="150">
            <template #default="{ row }">
              <span v-if="row.name">{{ row.name }}</span>
              <span v-else style="color:#999;">-</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100" align="center">
            <template #default="{ row }">
              <el-button size="small" type="primary" link @click="copyPhone(row.phone)">复制</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div v-if="contactTotal === 0 && !contactsLoading" style="text-align:center;color:#999;padding:30px;">
          暂无联系人
        </div>
      </div>

      <template #footer>
        <el-button @click="showContactsDialog = false">关闭</el-button>
        <el-button type="primary" @click="fetchContacts">刷新</el-button>
      </template>
    </el-dialog>

    <!-- 私聊消息弹窗 -->
    <el-dialog v-model="showPrivateDialog" :title="`私聊消息 - ${currentAccount}`" width="900px"
      :close-on-click-modal="false">
      <div>
        <div style="margin-bottom:12px;display:flex;gap:15px;flex-wrap:wrap;">
          <span>总消息: <el-tag type="info">{{ privateTotal }}</el-tag></span>
        </div>
        <el-table :data="privateMessages" border v-loading="privateLoading" max-height="450" stripe>
          <el-table-column type="index" label="#" width="50" />
          <el-table-column label="方向" width="70" align="center">
            <template #default="{ row }">
              <el-tag :type="row.isOutgoing ? 'primary' : 'success'" size="small">
                {{ row.isOutgoing ? '发送' : '接收' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="senderLid" label="发送者LID" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="row.isOutgoing" style="color:#999;">-</span>
              <span v-else>{{ row.senderLid }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="senderPhone" label="发送者手机号" width="140">
            <template #default="{ row }">
              <span v-if="row.isOutgoing" style="color:#409eff;">{{ row.account }}</span>
              <span v-else-if="row.senderPhone">{{ row.senderPhone }}</span>
              <span v-else style="color:#999;">-</span>
            </template>
          </el-table-column>
          <el-table-column prop="remoteJid" label="对方JID" min-width="160" show-overflow-tooltip />
          <el-table-column prop="content" label="消息内容" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="row.content">{{ row.content }}</span>
              <span v-else style="color:#999;">[非文本消息]</span>
            </template>
          </el-table-column>
          <el-table-column prop="messageType" label="类型" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="row.messageType === 'conversation' ? 'primary' : 'warning'">
                {{ row.messageType || 'text' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="receivedAt" label="时间" width="170">
            <template #default="{ row }">{{ formatTime(row.receivedAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="80" align="center">
            <template #default="{ row }">
              <el-button size="small" type="danger" link @click="handleDeletePrivate(row.id)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div style="margin-top:15px;display:flex;justify-content:flex-end">
          <el-pagination v-model:current-page="privatePage" v-model:page-size="privatePageSize"
            :page-sizes="[10, 20, 50, 100]" :total="privateTotal" layout="total, sizes, prev, pager, next"
            @size-change="fetchPrivateMessages" @current-change="fetchPrivateMessages" />
        </div>
      </div>
      <template #footer>
        <el-button @click="showPrivateDialog = false">关闭</el-button>
        <el-button type="primary" @click="fetchPrivateMessages">刷新</el-button>
      </template>
    </el-dialog>

    <!-- 批量添加账号对话框 -->
    <el-dialog v-model="showBatchAddDialog" title="批量添加账号" width="600px">
      <el-form :model="batchAddForm" label-width="100px">
        <el-form-item label="账号列表" required>
          <el-input v-model="batchAddForm.accountsText" type="textarea" :rows="10" placeholder="每行一个手机号" />
          <div style="font-size:12px;color:#999;margin-top:4px;">示例: 8612345678901</div>
        </el-form-item>
        <el-form-item label="账号分组">
          <el-input v-model="batchAddForm.group" placeholder="请输入分组名称（可选）" />
        </el-form-item>
        <el-form-item label="代理分组" required>
          <el-select v-model="batchAddForm.proxyGroup" placeholder="请选择代理分组" style="width:100%">
            <el-option v-for="item in proxyGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showBatchAddDialog = false">取消</el-button>
        <el-button type="primary" @click="handleBatchAdd" :loading="batchAddLoading">确定</el-button>
      </template>
    </el-dialog>

    <!-- 批量导入对话框 -->
    <el-dialog v-model="showImportDialog" title="批量导入账号" width="600px">
      <el-form :model="importForm" label-width="100px">
        <el-form-item label="账号文件" required>
          <el-upload ref="uploadRef" :auto-upload="false" multiple accept=".json,.txt" :limit="200"
            :on-change="handleFileChange" :on-remove="handleFileRemove" :on-exceed="handleExceed">
            <el-button type="primary" plain><el-icon>
                <FolderOpened />
              </el-icon> 选择文件</el-button>
          </el-upload>
        </el-form-item>
        <el-form-item label="账号分组">
          <el-input v-model="importForm.accountGroup" placeholder="请输入分组名称（可选）" />
        </el-form-item>
        <el-form-item label="代理分组" required>
          <el-select v-model="importForm.proxyGroup" placeholder="请选择代理分组" style="width:100%">
            <el-option v-for="item in proxyGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="importFiles.length > 0" label="已选文件">
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            <el-tag v-for="(file, index) in importFiles" :key="index" size="small" closable @close="removeFile(index)">
              {{ file.name }}
            </el-tag>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showImportDialog = false">取消</el-button>
        <el-button type="primary" @click="handleFileImport" :loading="importing">导入</el-button>
      </template>
    </el-dialog>

    <!-- 批量改代理对话框 -->
    <el-dialog v-model="showBatchProxyDialog" title="批量改代理" width="450px">
      <el-form label-width="100px">
        <el-form-item label="选中数量"><span>{{ selectedAccounts.length }} 个账号</span></el-form-item>
        <el-form-item label="代理分组" required>
          <el-select v-model="batchProxyGroup" placeholder="请选择代理分组" style="width:100%">
            <el-option v-for="item in proxyGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showBatchProxyDialog = false">取消</el-button>
        <el-button type="primary" @click="handleBatchProxy" :loading="batchProxyLoading">确定</el-button>
      </template>
    </el-dialog>

    <!-- 分组改代理对话框 -->
    <el-dialog v-model="showGroupProxyDialog" title="分组改代理" width="450px">
      <el-form label-width="100px">
        <el-form-item label="账号分组" required>
          <el-select v-model="groupProxyForm.accountGroup" placeholder="请选择账号分组" style="width:100%">
            <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="代理分组" required>
          <el-select v-model="groupProxyForm.proxyGroup" placeholder="请选择代理分组" style="width:100%">
            <el-option v-for="item in proxyGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-alert type="info" :closable="false" show-icon>
            <template #title>将对该分组下所有账号执行改代理操作，代理在下次登录时生效</template>
          </el-alert>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showGroupProxyDialog = false">取消</el-button>
        <el-button type="primary" @click="handleGroupProxy" :loading="groupProxyLoading">确定</el-button>
      </template>
    </el-dialog>

    <!-- 批量改分组对话框 -->
    <el-dialog v-model="showBatchGroupDialog" title="批量改分组" width="400px">
      <el-form label-width="80px">
        <el-form-item label="选中数量"><span>{{ selectedAccounts.length }} 个账号</span></el-form-item>
        <el-form-item label="新分组"><el-input v-model="batchGroupForm.group" placeholder="请输入分组名称" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showBatchGroupDialog = false">取消</el-button>
        <el-button type="primary" @click="handleBatchGroup">确定</el-button>
      </template>
    </el-dialog>

    <!-- 分组上线对话框 -->
    <el-dialog v-model="showGroupOnlineDialog" title="分组上线" width="450px">
      <el-form label-width="100px">
        <el-form-item label="选择分组" required>
          <el-select v-model="onlineGroup" placeholder="请选择要上线的分组" style="width:100%">
            <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showGroupOnlineDialog = false">取消</el-button>
        <el-button type="primary" @click="handleGroupOnline" :loading="groupOnlineLoading">确定上线</el-button>
      </template>
    </el-dialog>

    <!-- 分组下线对话框 -->
    <el-dialog v-model="showGroupOfflineDialog" title="分组下线" width="450px">
      <el-form label-width="100px">
        <el-form-item label="选择分组" required>
          <el-select v-model="offlineGroup" placeholder="请选择要下线的分组" style="width:100%">
            <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showGroupOfflineDialog = false">取消</el-button>
        <el-button type="danger" @click="handleGroupOffline" :loading="groupOfflineLoading">确定下线</el-button>
      </template>
    </el-dialog>

    <!-- 二维码对话框 -->
    <el-dialog v-model="showQRDialog" title="扫码登录" width="450px" :close-on-click-modal="false">
      <div class="qr-container" v-loading="qrLoading">

        <!-- ✅ 状态1：获取成功，显示二维码 -->
        <div v-if="qrCode" class="qr-image-wrapper">
          <img :src="'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(qrCode)"
            alt="二维码" />
          <p class="qr-tip">请使用 WhatsApp 扫描二维码登录</p>
          <div style="margin-top:12px;width:100%;">
            <div style="display:flex;gap:8px;align-items:center;background:#f5f7fa;padding:8px 12px;border-radius:4px;">
              <el-input v-model="qrCode" readonly size="small" style="flex:1;font-size:12px;" @click="copyQRCode" />
              <el-button size="small" type="primary" @click="copyQRCode">
                <el-icon>
                  <CopyDocument />
                </el-icon> 复制
              </el-button>
            </div>
          </div>
        </div>

        <!-- ✅ 状态2：获取失败，显示提示和重试按钮 -->
        <div v-else-if="!qrLoading && qrErrorMsg" class="qr-empty">
          <el-icon :size="48" color="#f56c6c">
            <CircleCloseFilled />
          </el-icon>
          <p style="color: #f56c6c; font-weight: bold; margin: 10px 0;">获取二维码失败</p>
          <p style="font-size: 13px; color: #666; text-align: center; word-break: break-all; padding: 0 20px;">
            {{ qrErrorMsg }}
          </p>
          <el-button type="primary" @click="retryQRCode" style="margin-top: 10px;">
            <el-icon>
              <Refresh />
            </el-icon> 重新获取
          </el-button>
        </div>

        <!-- ✅ 状态3：还在加载中，占个位防止弹窗突然塌陷 -->
        <div v-else-if="!qrLoading && !qrCode && !qrErrorMsg" class="qr-empty">
          <el-icon :size="48">
            <Picture />
          </el-icon>
          <p>等待获取二维码...</p>
        </div>

      </div>
    </el-dialog>

    <!-- 批量修改资料对话框 -->
    <el-dialog v-model="showBatchProfileDialog" title="批量修改资料" width="650px" :close-on-click-modal="false">
      <el-form :model="batchProfileForm" label-width="120px">
        <el-form-item label="选中账号">
          <span>{{ selectedAccounts.length }} 个账号</span>
          <el-tag v-for="acc in selectedAccounts.slice(0, 5)" :key="acc" size="small" style="margin-left:4px;">
            {{ acc }}
          </el-tag>
          <span v-if="selectedAccounts.length > 5" style="color:#999;font-size:12px;margin-left:4px;">
            +{{ selectedAccounts.length - 5 }}
          </span>
        </el-form-item>

        <el-form-item label="昵称">
          <el-input v-model="batchProfileForm.nickname" placeholder="请输入新昵称（留空则不修改）" />
        </el-form-item>

        <el-form-item label="头像">
          <el-radio-group v-model="batchProfileForm.avatarType" size="small" style="margin-bottom:8px;">
            <el-radio-button value="upload">上传图片</el-radio-button>
            <el-radio-button value="url">URL</el-radio-button>
            <el-radio-button value="group">从分组选取</el-radio-button>
          </el-radio-group>

          <div v-if="batchProfileForm.avatarType === 'upload'" style="display:flex;gap:10px;align-items:center;">
            <el-upload ref="avatarUploadRef" :auto-upload="false" :limit="1" accept="image/*"
              :on-change="handleAvatarFileChange" :on-remove="handleAvatarRemove">
              <el-button type="primary" plain><el-icon>
                  <Upload />
                </el-icon> 选择图片</el-button>
            </el-upload>
            <span v-if="avatarFile" style="font-size:12px;color:#999;">
              {{ avatarFile.name }} ({{ (avatarFile.size / 1024).toFixed(0) }}KB)
            </span>
          </div>

          <el-input v-else-if="batchProfileForm.avatarType === 'url'" v-model="batchProfileForm.imageUrl"
            placeholder="请输入头像图片 URL" />

          <el-select v-else-if="batchProfileForm.avatarType === 'group'" v-model="batchProfileForm.avatarGroup"
            placeholder="选择头像分组" style="width:100%" clearable>
            <el-option v-for="item in avatarGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>

          <div style="font-size:12px;color:#999;margin-top:4px;">
            <span v-if="batchProfileForm.avatarType === 'upload'">支持 JPG/PNG，自动压缩为 640x640</span>
            <span v-else-if="batchProfileForm.avatarType === 'url'">URL 方式：图片需公网可访问</span>
            <span v-else>从分组中随机选取头像</span>
          </div>
        </el-form-item>

        <el-form-item label="状态">
          <el-input v-model="batchProfileForm.status" placeholder="请输入新状态（留空则不修改）" />
        </el-form-item>

        <el-form-item>
          <el-alert type="info" :closable="false" show-icon>
            <template #title>• 至少填写一项 • 仅对在线账号生效 • 头像支持上传、URL 或从分组选取</template>
          </el-alert>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showBatchProfileDialog = false">取消</el-button>
        <el-button type="primary" @click="handleBatchProfile" :loading="batchProfileLoading">确定修改</el-button>
      </template>
    </el-dialog>

    <!-- 分组改资料对话框 -->
    <el-dialog v-model="showGroupProfileDialog" title="分组改资料" width="550px">
      <el-form :model="groupProfileForm" label-width="100px">
        <el-form-item label="账号分组" required>
          <el-select v-model="groupProfileForm.accountGroup" placeholder="请选择账号分组" style="width:100%">
            <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>

        <el-form-item label="昵称">
          <el-input v-model="groupProfileForm.nickname" placeholder="请输入新昵称（留空则不修改）" />
        </el-form-item>

        <el-form-item label="头像">
          <el-radio-group v-model="groupProfileForm.avatarType" size="small" style="margin-bottom:8px;">
            <el-radio-button value="group">从分组选取</el-radio-button>
            <el-radio-button value="url">URL</el-radio-button>
          </el-radio-group>

          <el-select v-if="groupProfileForm.avatarType === 'group'" v-model="groupProfileForm.avatarGroup"
            placeholder="选择头像分组" style="width:100%" clearable>
            <el-option v-for="item in avatarGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>

          <el-input v-else v-model="groupProfileForm.imageUrl" placeholder="请输入头像图片 URL" />

          <div style="font-size:12px;color:#999;margin-top:4px;">
            <span v-if="groupProfileForm.avatarType === 'group'">从分组中随机选取头像</span>
            <span v-else>URL 方式：图片需公网可访问</span>
          </div>
        </el-form-item>

        <el-form-item label="状态">
          <el-input v-model="groupProfileForm.status" placeholder="请输入新状态（留空则不修改）" />
        </el-form-item>

        <el-form-item>
          <el-alert type="info" :closable="false" show-icon>
            <template #title>将对该分组下所有账号执行修改，仅对在线账号生效</template>
          </el-alert>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showGroupProfileDialog = false">取消</el-button>
        <el-button type="primary" @click="handleGroupProfile" :loading="groupProfileLoading">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { useAuthStore } from '@/stores/auth'
import { copyToClipboard } from '@/utils/clipboard'
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { debounce } from 'lodash'
import {
  Plus, Refresh, Folder, Picture, Upload, FolderOpened,
  Promotion, SwitchButton, Connection, Download, Delete, Edit, ChatDotRound, CopyDocument, User,
  CircleCloseFilled // ✅ 新增
} from '@element-plus/icons-vue'
import whatsapp from '@/api/whatsapp'
import api from '@/api'
import dayjs from 'dayjs'

// ============ 状态 ============
const filterIsLogin = ref('')
const accounts = ref([])
const accountGroups = ref([])
const manualGroups = ref([])
const proxyGroups = ref([])
const avatarGroups = ref([])
const loading = ref(false)
const qrLoading = ref(false)
const selectedAccounts = ref([])
const manualGroupStorageKey = 'manual-account-groups'
const createAccountGroup = async () => {
  try {
    const { value } = await ElMessageBox.prompt('请输入账号分组名称', '新建账号分组', {
      confirmButtonText: '创建', cancelButtonText: '取消', inputPlaceholder: '例如：主账号',
      inputValidator: (value) => value?.trim() ? true : '分组名称不能为空'
    })
    const name = value.trim()
    if ([...accountGroups.value.map(item => item.name), ...manualGroups.value].includes(name)) {
      ElMessage.warning('该分组已存在')
      return
    }
    manualGroups.value.push(name)
    localStorage.setItem(manualGroupStorageKey, JSON.stringify(manualGroups.value))
    accountGroups.value.push({ name, count: 0 })
    selectAccountGroup(name)
    ElMessage.success('分组创建成功')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error('创建分组失败')
  }
}
const selectAccountGroup = (group) => {
  filterGroup.value = group
  page.value = 1
  fetchAccounts()
}
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const searchKeyword = ref('')
const filterPhoneTag = ref('')
const filterStatus = ref('')
const clearQueueLoading = ref(false)
const filterGroup = ref('')
const qrCode = ref('')
const qrErrorMsg = ref('')  // ✅ 新增：存储错误提示
let currentQRAccount = null // ✅ 新增：记录当前正在操作的账号对象
const authStore = useAuthStore()
const userRole = computed(() => authStore.userInfo?.role || 3) // 默认给最低权限(3)
// ✅ 新增：排序状态
const sortField = ref('')
const sortOrder = ref('')

// 弹窗状态
const showBatchAddDialog = ref(false)
const showImportDialog = ref(false)
const showBatchGroupDialog = ref(false)
const showBatchProxyDialog = ref(false)
const showGroupProxyDialog = ref(false)
const showBatchProfileDialog = ref(false)
const showGroupProfileDialog = ref(false)
const showQRDialog = ref(false)
const importing = ref(false)
const uploadRef = ref(null)
const importFiles = ref([])

// 分组上线/下线
const showGroupOnlineDialog = ref(false)
const onlineGroup = ref('')
const groupOnlineLoading = ref(false)
const showGroupOfflineDialog = ref(false)
const offlineGroup = ref('')
const groupOfflineLoading = ref(false)

// 批量改代理
const batchProxyGroup = ref('')
const batchProxyLoading = ref(false)

// 分组改代理
const groupProxyLoading = ref(false)
const groupProxyForm = reactive({
  accountGroup: '',
  proxyGroup: ''
})

// 分组改资料
const groupProfileLoading = ref(false)
const groupProfileForm = reactive({
  accountGroup: '',
  nickname: '',
  avatarType: 'group',
  avatarGroup: '',
  imageUrl: '',
  status: ''
})

// 批量上线/下线
const batchOnlineLoading = ref(false)
const batchOfflineLoading = ref(false)

// 批量删除
const batchDeleteLoading = ref(false)

// 批量添加账号
const batchAddLoading = ref(false)
const batchAddForm = reactive({
  accountsText: '',
  group: '',
  proxyGroup: ''
})

// 批量修改资料
const batchProfileLoading = ref(false)
const avatarFile = ref(null)
const avatarUploadRef = ref(null)
const batchProfileForm = reactive({
  nickname: '',
  avatarType: 'upload',
  imageUrl: '',
  avatarGroup: '',
  status: ''
})

// 私聊消息
const showPrivateDialog = ref(false)
const currentAccount = ref('')
const privateMessages = ref([])
const privateLoading = ref(false)
const privateTotal = ref(0)
const privatePage = ref(1)
const privatePageSize = ref(20)

// 表单
const importForm = reactive({
  proxyGroup: '',
  accountGroup: ''
})
const batchGroupForm = reactive({
  group: ''
})

// 防抖搜索
const debounceFetchAccounts = debounce(() => {
  page.value = 1
  fetchAccounts()
}, 500)

// 状态映射
const statusMap = {
  'online': '在线',
  'normal': '在线',
  'logging': '登录中',
  'offline': '离线',
  'banned': '封禁',
  'expired': '过期',
  'requesting_pair_code': '请求配对码中',
  'waiting_pair_code': '等待配对码'
}
const statusTypeMap = {
  'online': 'success',
  'normal': 'success',
  'logging': 'warning',
  'offline': 'info',
  'banned': 'danger',
  'expired': 'danger',
  'requesting_pair_code': 'warning',
  'waiting_pair_code': 'warning'
}
const getStatusText = (s) => statusMap[s] || s || '未知'
const getStatusType = (s) => statusTypeMap[s] || 'info'
const formatTime = (t) => t ? dayjs(t).format('YYYY-MM-DD HH:mm:ss') : '-'

// ============ 数据获取 ============
const fetchAccountGroups = async () => {
  try {
    const res = await api.get('/whatsapp/accounts/groups')
    if (res.code === 0) {
      const groups = res.data || []
      accountGroups.value = [...groups, ...manualGroups.value.filter(name => !groups.some(item => item.name === name)).map(name => ({ name, count: 0 }))]
    }
  } catch (e) { }
}

const fetchProxyGroups = async () => {
  try {
    const res = await api.get('/proxies/groups')
    if (res.code === 0) proxyGroups.value = res.data || []
  } catch (e) { }
}

const fetchAvatarGroups = async () => {
  try {
    const res = await api.get('/avatar-materials/groups')
    if (res.code === 0) avatarGroups.value = res.data || []
  } catch (e) { }
}

// ✅ 修改：获取账号列表，支持排序参数
const fetchAccounts = async () => {
  loading.value = true
  try {
    const params = { page: page.value, page_size: pageSize.value }
    if (filterGroup.value) params.group = filterGroup.value
    if (filterStatus.value) params.status = filterStatus.value
    if (searchKeyword.value) params.keyword = searchKeyword.value
    if (filterPhoneTag.value) params.phone_tag = filterPhoneTag.value
    if (filterIsLogin.value !== '') params.is_login = filterIsLogin.value

    if (sortField.value && sortOrder.value) {
      params.sort_field = sortField.value
      params.sort_order = sortOrder.value
    }

    const res = await api.get('/whatsapp/accounts/list', { params })
    if (res.code === 0) {
      const result = res.data
      if (Array.isArray(result)) {
        accounts.value = result
        total.value = result.length
      } else {
        accounts.value = result.data || []
        total.value = result.total || 0
      }
    }
  } catch (e) {
    ElMessage.error('获取账号列表失败')
  } finally {
    loading.value = false
  }
}

// ✅ 新增：处理表头排序
const handleSortChange = ({ prop, order }) => {
  if (order) {
    sortField.value = prop
    sortOrder.value = order === 'ascending' ? 'asc' : 'desc'
  } else {
    sortField.value = ''
    sortOrder.value = ''
  }
  fetchAccounts()
}

// ============ 配对详情相关 ============
const pairFilterLogin = ref('')
const showPairsDialog = ref(false)
const pairsLoading = ref(false)
const pairInfo = reactive({
  account: '',
  phoneTag: '',
  positionTag: '',
  totalPairs: 0,
  pairedList: []
})

const filteredPairs = computed(() => {
  if (!pairInfo.pairedList) return []
  if (pairFilterLogin.value === '') return pairInfo.pairedList
  const targetVal = pairFilterLogin.value === 'true'
  return pairInfo.pairedList.filter(item => item.isLogin === targetVal)
})

const openPairsDialog = async (row) => {
  pairInfo.account = row.account
  pairInfo.phoneTag = row.phoneTag || ''
  pairInfo.positionTag = row.positionTag || ''
  pairInfo.totalPairs = row.chatPairs || 0
  pairInfo.pairedList = []
  showPairsDialog.value = true
  pairsLoading.value = true

  try {
    const res = await api.get(`/whatsapp/accounts/${row.account}/pairs`)
    if (res.code === 0) {
      pairInfo.totalPairs = res.data.total_pairs
      pairInfo.pairedList = res.data.paired_list || []
    } else {
      ElMessage.error(res.message || '获取配对记录失败')
    }
  } catch (e) {
    ElMessage.error('获取失败: ' + (e.message || ''))
  } finally {
    pairsLoading.value = false
  }
}

// 解除配对
const handleRemovePair = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确定要解除与 ${row.account} 的配对关系吗？`,
      '提示',
      { type: 'warning' }
    )

    const res = await api.post('/whatsapp/accounts/remove-pair', {
      account: pairInfo.account,
      peer: row.account
    })

    if (res.code === 0) {
      ElMessage.success('已解除配对')
      openPairsDialog({ account: pairInfo.account })
    } else {
      ElMessage.error(res.message || '解除失败')
    }
  } catch (e) {
    if (e !== 'cancel') ElMessage.error('解除失败')
  }
}

// ✅ 新增：手动添加配对
const showAddPairDialog = ref(false)
const addingPair = ref(false)
const addPairForm = reactive({ peer: '' })

const handleAddPair = async () => {
  if (!addPairForm.peer.trim()) {
    ElMessage.warning('请输入要配对的号码')
    return
  }
  addingPair.value = true
  try {
    const res = await api.post('/whatsapp/accounts/add-pair', {
      account: pairInfo.account,
      peer: addPairForm.peer.trim()
    })
    if (res.code === 0) {
      ElMessage.success('配对添加成功')
      showAddPairDialog.value = false
      addPairForm.peer = ''
      openPairsDialog({ account: pairInfo.account })
    } else {
      ElMessage.error(res.message || '添加失败')
    }
  } catch (e) {
    ElMessage.error('添加失败: ' + (e.message || ''))
  } finally {
    addingPair.value = false
  }
}

// ✅ 新增：手动删除配对
const showDeletePairDialog = ref(false)
const deletingPair = ref(false)
const deletePairForm = reactive({ peer: '' })

const handleDeletePair = async () => {
  if (!deletePairForm.peer.trim()) {
    ElMessage.warning('请输入要删除的号码')
    return
  }
  deletingPair.value = true
  try {
    const res = await api.post('/whatsapp/accounts/delete-pair', {
      account: pairInfo.account,
      peer: deletePairForm.peer.trim()
    })
    if (res.code === 0) {
      ElMessage.success('配对已删除')
      showDeletePairDialog.value = false
      deletePairForm.peer = ''
      openPairsDialog({ account: pairInfo.account })
    } else {
      ElMessage.error(res.message || '删除失败')
    }
  } catch (e) {
    ElMessage.error('删除失败: ' + (e.message || ''))
  } finally {
    deletingPair.value = false
  }
}

// 快捷发消息
const showSendMsgDialog = ref(false)
const sendingMsg = ref(false)
const sendMsgForm = reactive({
  to: '',
  content: '',
  actionType: 'send'
})

const openSendMsg = (row, type) => {
  sendMsgForm.to = row.account
  sendMsgForm.content = ''
  sendMsgForm.actionType = type
  showSendMsgDialog.value = true
}

const handleSendMsg = async () => {
  if (!sendMsgForm.content.trim()) {
    ElMessage.warning('请输入消息内容')
    return
  }

  sendingMsg.value = true
  try {
    const isSend = sendMsgForm.actionType === 'send'
    const senderAccount = isSend ? pairInfo.account : sendMsgForm.to
    const receiverAccount = isSend ? sendMsgForm.to : pairInfo.account

    const res = await api.post('/whatsapp/messages/send', {
      account: senderAccount,
      to: receiverAccount,
      type: 'text',
      content: sendMsgForm.content.trim()
    })

    if (res.code === 0) {
      ElMessage.success(isSend ? '发送成功' : '模拟回复成功')
      showSendMsgDialog.value = false
    } else {
      ElMessage.error(res.message || '发送失败')
    }
  } catch (e) {
    ElMessage.error('发送失败: ' + (e.message || ''))
  } finally {
    sendingMsg.value = false
  }
}

// ============ 标记与备注 ============
const showTagDialog = ref(false)
const tagSaving = ref(false)
const tagForm = reactive({
  account: '',
  phoneTag: '',
  positionTag: ''
})

const openTagDialog = (row) => {
  tagForm.account = row.account
  tagForm.phoneTag = row.phoneTag || ''
  tagForm.positionTag = row.positionTag || ''
  showTagDialog.value = true
}

const handleSaveTag = async () => {
  if (!tagForm.account) return
  tagSaving.value = true
  try {
    const res = await api.put(`/whatsapp/accounts/${tagForm.account}/tag`, {
      phoneTag: tagForm.phoneTag.trim(),
      positionTag: tagForm.positionTag.trim()
    })
    if (res.code === 0) {
      ElMessage.success('标记已保存')
      showTagDialog.value = false
      fetchAccounts()
    } else {
      ElMessage.error(res.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败: ' + (e.message || ''))
  } finally {
    tagSaving.value = false
  }
}

const showRemarkDialog = ref(false)
const remarkSaving = ref(false)
const remarkForm = reactive({
  account: '',
  remark: ''
})

const openRemarkDialog = (row) => {
  remarkForm.account = row.account
  remarkForm.remark = row.remark || ''
  showRemarkDialog.value = true
}

const handleSaveRemark = async () => {
  if (!remarkForm.account) return
  remarkSaving.value = true
  try {
    const res = await api.put(`/whatsapp/accounts/${remarkForm.account}/remark`, {
      remark: remarkForm.remark.trim()
    })
    if (res.code === 0) {
      ElMessage.success('备注已保存')
      showRemarkDialog.value = false
      fetchAccounts()
    } else {
      ElMessage.error(res.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败: ' + (e.message || ''))
  } finally {
    remarkSaving.value = false
  }
}

// ============ 联系人列表 ============
const showContactsDialog = ref(false)
const currentContactAccount = ref('')
const contacts = ref([])
const contactsLoading = ref(false)
const contactTotal = ref(0)
const contactSearchKeyword = ref('')

const getErrCodeType = (code) => {
  const map = {
    401: 'warning',
    403: 'danger',
    404: 'info',
  }
  return map[code] || 'danger'
}

const filteredContacts = computed(() => {
  if (!contactSearchKeyword.value) return contacts.value
  const kw = contactSearchKeyword.value.toLowerCase()
  return contacts.value.filter(c => {
    const phone = String(c.phone || '')
    const name = String(c.name || '')
    return phone.includes(kw) || name.toLowerCase().includes(kw)
  })
})

const showContacts = async (account) => {
  currentContactAccount.value = account
  contactSearchKeyword.value = ''
  showContactsDialog.value = true
  await fetchContacts()
}

const fetchContacts = async () => {
  if (!currentContactAccount.value) return
  contactsLoading.value = true
  try {
    const res = await api.get('/whatsapp/contacts/list', {
      params: { account: currentContactAccount.value }
    })
    if (res.code === 0 && res.data) {
      const rawContacts = res.data.contacts || []
      contacts.value = rawContacts
        .filter(c => c.peerPhone || c.peerId)
        .map(c => {
          let phone = ''
          if (c.peerPhone) {
            phone = String(c.peerPhone)
          } else if (c.peerId) {
            phone = String(c.peerId).split('@')[0]
          }
          return {
            phone: phone,
            name: String(c.peerName || '')
          }
        })
        .filter(c => c.phone && c.phone !== '0')
      contactTotal.value = contacts.value.length
    } else {
      contacts.value = []
      contactTotal.value = 0
    }
  } catch (error) {
    ElMessage.error('获取联系人失败: ' + (error.message || ''))
    contacts.value = []
    contactTotal.value = 0
  } finally {
    contactsLoading.value = false
  }
}

const copyPhone = (phone) => copyToClipboard(phone, '已复制: ' + phone)

// ============ 私聊消息 ============
const showPrivateMessages = async (account) => {
  currentAccount.value = account
  privatePage.value = 1
  showPrivateDialog.value = true
  await fetchPrivateMessages()
}

const fetchPrivateMessages = async () => {
  if (!currentAccount.value) return
  privateLoading.value = true
  try {
    const res = await api.get('/private-messages/list', {
      params: { account: currentAccount.value, page: privatePage.value, page_size: privatePageSize.value }
    })
    if (res.code === 0) {
      privateMessages.value = res.data.data || []
      privateTotal.value = res.data.total || 0
    }
  } catch (e) {
    ElMessage.error('获取私聊消息失败')
  } finally {
    privateLoading.value = false
  }
}

const handleDeletePrivate = async (id) => {
  try {
    await ElMessageBox.confirm('确定要删除该消息吗？', '提示', { type: 'warning' })
    const res = await api.delete(`/private-messages/${id}/delete`)
    if (res.code === 0) { ElMessage.success('删除成功'); fetchPrivateMessages() }
  } catch (e) {
    if (e !== 'cancel') ElMessage.error('删除失败')
  }
}

// ============ 选中账号 ============
const handleSelectionChange = (selection) => {
  selectedAccounts.value = selection.map(item => item.account)
}

// ============ 批量删除 ============
const handleBatchDelete = async () => {
  if (selectedAccounts.value.length === 0) { ElMessage.warning('请先选择账号'); return }
  try {
    await ElMessageBox.confirm(`确定删除 ${selectedAccounts.value.length} 个账号？不可恢复！`, '提示', { type: 'error' })
    batchDeleteLoading.value = true
    let success = 0, fail = 0
    for (const account of selectedAccounts.value) {
      const res = await whatsapp.deleteAccount(account)
      if (res.code === 0) success++
      else fail++
      await new Promise(r => setTimeout(r, 50))
    }
    ElMessage.success(`成功删除 ${success} 个，失败 ${fail} 个`)
    selectedAccounts.value = []
    fetchAccounts()
    fetchAccountGroups()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error('批量删除失败: ' + (e.message || ''))
  } finally {
    batchDeleteLoading.value = false
  }
}

// ============ 批量添加 ============
const handleBatchAdd = async () => {
  const accounts = batchAddForm.accountsText.split('\n').map(a => a.trim()).filter(a => a !== '')
  if (accounts.length === 0) { ElMessage.warning('请输入至少一个手机号'); return }
  if (!batchAddForm.proxyGroup) { ElMessage.warning('请选择代理分组'); return }
  batchAddLoading.value = true
  try {
    const res = await api.post('/whatsapp/accounts/batch/add', {
      accounts, group: batchAddForm.group || '', proxyGroup: batchAddForm.proxyGroup
    })
    if (res.code === 0) {
      const { success, failed, duplicate, total } = res.data
      ElMessage.success(`添加完成：成功 ${success} 个，失败 ${failed} 个，重复 ${duplicate} 个，共 ${total} 个`)
      showBatchAddDialog.value = false
      batchAddForm.accountsText = ''
      batchAddForm.group = ''
      batchAddForm.proxyGroup = ''
      fetchAccounts(); fetchAccountGroups(); fetchProxyGroups()
    }
  } catch (e) {
    ElMessage.error('批量添加失败: ' + (e.message || ''))
  } finally {
    batchAddLoading.value = false
  }
}

// ============ 批量导入 ============
const handleFileChange = (file) => { importFiles.value.push(file) }
const handleFileRemove = (file) => {
  const index = importFiles.value.findIndex(f => f.uid === file.uid)
  if (index !== -1) importFiles.value.splice(index, 1)
}
const removeFile = (index) => { importFiles.value.splice(index, 1) }
const handleExceed = () => { ElMessage.warning('最多只能选择200个文件') }

const handleFileImport = async () => {
  if (importFiles.value.length === 0) { ElMessage.warning('请选择账号文件'); return }
  if (!importForm.proxyGroup) { ElMessage.warning('请选择代理分组'); return }
  importing.value = true
  try {
    const allPhones = []
    for (const file of importFiles.value) {
      const content = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = (e) => resolve(e.target.result)
        reader.onerror = reject
        reader.readAsText(file.raw)
      })
      const trimmed = content.trim()
      let phones = []
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          const jsonData = JSON.parse(trimmed)
          if (jsonData.Phone) phones.push(jsonData.Phone)
          else if (jsonData.data && jsonData.data.Phone) phones.push(jsonData.data.Phone)
          else if (jsonData.me && jsonData.me.id) {
            const id = jsonData.me.id
            const phone = id.split('@')[0].split(':')[0]
            phones.push(phone)
          } else if (Array.isArray(jsonData)) {
            jsonData.forEach(item => {
              if (item.Phone) phones.push(item.Phone)
              else if (item.data && item.data.Phone) phones.push(item.data.Phone)
            })
          }
          if (phones.length === 0) {
            const matches = trimmed.match(/\d{10,15}/g)
            phones = matches || []
          }
        } catch (e) {
          const matches = trimmed.match(/\d{10,15}/g)
          phones = matches || []
        }
      } else {
        const lines = trimmed.split('\n').filter(line => line.trim())
        for (const line of lines) {
          const parts = line.split(',').map(s => s.trim())
          const firstPart = parts[0]
          if (/^\d{10,15}$/.test(firstPart)) phones.push(firstPart)
          else {
            const matches = line.match(/\d{10,15}/)
            if (matches) phones.push(matches[0])
          }
        }
      }
      allPhones.push(...phones)
    }
    const uniquePhones = [...new Set(allPhones)]
    if (uniquePhones.length === 0) { ElMessage.warning('未能提取到手机号'); importing.value = false; return }
    const res = await api.post('/whatsapp/accounts/batch/add', {
      accounts: uniquePhones, group: importForm.accountGroup || '', proxyGroup: importForm.proxyGroup
    })
    if (res.code === 0) {
      const { success, failed, duplicate, total } = res.data
      ElMessage.success(`添加完成：成功 ${success} 个，失败 ${failed} 个，重复 ${duplicate} 个，共 ${total} 个`)
      showImportDialog.value = false
      importFiles.value = []
      importForm.accountGroup = ''
      uploadRef.value?.clearFiles()
      fetchAccounts(); fetchAccountGroups(); fetchProxyGroups()
    }
  } catch (e) {
    ElMessage.error('导入失败: ' + (e.message || ''))
  } finally {
    importing.value = false
  }
}

// ============ 批量改分组 ============
const handleBatchGroup = async () => {
  if (selectedAccounts.value.length === 0) {
    ElMessage.warning('请先选择账号')
    return
  }
  if (!batchGroupForm.group) {
    ElMessage.warning('请输入分组名称')
    return
  }

  try {
    // ✅ 改为直接发一个请求
    const res = await api.post('/whatsapp/accounts/batch/group', {
      accounts: selectedAccounts.value,
      group: batchGroupForm.group
    })

    if (res.code === 0) {
      ElMessage.success(`成功更新 ${res.data.success_count} 个账号的分组`)
      showBatchGroupDialog.value = false
      batchGroupForm.group = ''
      selectedAccounts.value = []
      fetchAccounts()
      fetchAccountGroups()
    } else {
      ElMessage.error(res.message || '批量改分组失败')
    }
  } catch (e) {
    ElMessage.error('批量改分组失败: ' + (e.message || ''))
  }
}

// ============ 批量改代理 ============
const handleBatchProxy = async () => {
  if (selectedAccounts.value.length === 0) { ElMessage.warning('请先选择账号'); return }
  if (!batchProxyGroup.value) { ElMessage.warning('请选择代理分组'); return }
  batchProxyLoading.value = true
  try {
    const res = await api.post('/whatsapp/accounts/batch/proxy', {
      accounts: selectedAccounts.value,
      proxyGroup: batchProxyGroup.value
    })
    if (res.code === 0) {
      ElMessage.success(`已提交 ${res.data.total} 个账号的改代理任务`)
      showBatchProxyDialog.value = false
      batchProxyGroup.value = ''
      selectedAccounts.value = []
      setTimeout(() => {
        fetchAccounts()
        fetchProxyGroups()
      }, 2000)
    } else {
      ElMessage.error(res.message || '批量改代理失败')
    }
  } catch (e) {
    ElMessage.error('批量改代理失败: ' + (e.message || ''))
  } finally {
    batchProxyLoading.value = false
  }
}

// ============ 分组改代理 ============
const handleGroupProxy = async () => {
  if (!groupProxyForm.accountGroup) {
    ElMessage.warning('请选择账号分组')
    return
  }
  if (!groupProxyForm.proxyGroup) {
    ElMessage.warning('请选择代理分组')
    return
  }

  groupProxyLoading.value = true
  try {
    const res = await api.get('/whatsapp/accounts/by-group', {
      params: { group: groupProxyForm.accountGroup }
    })
    if (res.code !== 0 || !res.data || res.data.length === 0) {
      ElMessage.warning('该分组没有账号')
      return
    }

    const accounts = res.data.map(a => a.account)
    const proxyRes = await api.post('/whatsapp/accounts/batch/proxy', {
      accounts: accounts,
      proxyGroup: groupProxyForm.proxyGroup
    })
    if (proxyRes.code === 0) {
      ElMessage.success(`已提交 ${accounts.length} 个账号的改代理任务`)
      showGroupProxyDialog.value = false
      groupProxyForm.accountGroup = ''
      groupProxyForm.proxyGroup = ''
      setTimeout(() => {
        fetchAccounts()
        fetchProxyGroups()
      }, 2000)
    }
  } catch (e) {
    ElMessage.error('操作失败: ' + (e.message || ''))
  } finally {
    groupProxyLoading.value = false
  }
}

// ============ 分组改资料 ============
const handleGroupProfile = async () => {
  if (!groupProfileForm.accountGroup) {
    ElMessage.warning('请选择账号分组')
    return
  }

  const hasNickname = groupProfileForm.nickname && groupProfileForm.nickname.trim() !== ''
  const hasImageUrl = groupProfileForm.imageUrl && groupProfileForm.imageUrl.trim() !== ''
  const hasStatus = groupProfileForm.status && groupProfileForm.status.trim() !== ''
  const hasAvatarGroup = groupProfileForm.avatarGroup && groupProfileForm.avatarGroup.trim() !== ''

  if (!hasNickname && !hasImageUrl && !hasStatus && !hasAvatarGroup) {
    ElMessage.warning('请至少填写一项要修改的内容')
    return
  }

  groupProfileLoading.value = true
  try {
    const res = await api.get('/whatsapp/accounts/by-group', {
      params: { group: groupProfileForm.accountGroup }
    })
    if (res.code !== 0 || !res.data || res.data.length === 0) {
      ElMessage.warning('该分组没有账号')
      return
    }

    const accounts = res.data.map(a => a.account)
    let hasError = false

    if (hasNickname) {
      const nickRes = await api.post('/whatsapp/accounts/batch/nickname', {
        accounts: accounts,
        nickname: groupProfileForm.nickname.trim()
      })
      if (nickRes.code !== 0) {
        ElMessage.error('修改昵称失败: ' + (nickRes.message || ''))
        hasError = true
      } else {
        ElMessage.success(`昵称修改已提交 (${accounts.length} 个账号)`)
      }
    }

    if (hasAvatarGroup) {
      const avatarRes = await api.post('/whatsapp/accounts/batch/avatar-group', {
        accounts: accounts,
        group: groupProfileForm.avatarGroup
      })
      if (avatarRes.code !== 0) {
        ElMessage.error('修改头像失败: ' + (avatarRes.message || ''))
        hasError = true
      } else {
        ElMessage.success(`头像修改已提交 (${accounts.length} 个账号)`)
      }
    }

    if (hasImageUrl) {
      const avatarRes = await api.post('/whatsapp/accounts/batch/avatar', {
        accounts: accounts,
        imageUrl: groupProfileForm.imageUrl.trim()
      })
      if (avatarRes.code !== 0) {
        ElMessage.error('修改头像失败: ' + (avatarRes.message || ''))
        hasError = true
      } else {
        ElMessage.success(`头像修改已提交 (${accounts.length} 个账号)`)
      }
    }

    if (hasStatus) {
      const statusRes = await api.post('/whatsapp/accounts/batch/status', {
        accounts: accounts,
        status: groupProfileForm.status.trim()
      })
      if (statusRes.code !== 0) {
        ElMessage.error('修改状态失败: ' + (statusRes.message || ''))
        hasError = true
      } else {
        ElMessage.success(`状态修改已提交 (${accounts.length} 个账号)`)
      }
    }

    if (!hasError) {
      showGroupProfileDialog.value = false
      groupProfileForm.accountGroup = ''
      groupProfileForm.nickname = ''
      groupProfileForm.avatarType = 'group'
      groupProfileForm.avatarGroup = ''
      groupProfileForm.imageUrl = ''
      groupProfileForm.status = ''
      setTimeout(() => fetchAccounts(), 3000)
    }
  } catch (e) {
    ElMessage.error('操作失败: ' + (e.message || ''))
  } finally {
    groupProfileLoading.value = false
  }
}

// ============ 头像上传 ============
const handleAvatarFileChange = (file) => { avatarFile.value = file.raw }
const handleAvatarRemove = () => { avatarFile.value = null; avatarUploadRef.value?.clearFiles() }

// ============ 批量修改资料 ============
const handleBatchProfile = async () => {
  if (selectedAccounts.value.length === 0) { ElMessage.warning('请先选择账号'); return }

  const hasNickname = batchProfileForm.nickname?.trim()
  const hasImageUrl = batchProfileForm.imageUrl?.trim()
  const hasStatus = batchProfileForm.status?.trim()
  const hasAvatarGroup = batchProfileForm.avatarGroup?.trim()
  const hasAvatarFile = avatarFile.value !== null

  if (!hasNickname && !hasImageUrl && !hasStatus && !hasAvatarGroup && !hasAvatarFile) {
    ElMessage.warning('请至少填写一项要修改的内容')
    return
  }

  batchProfileLoading.value = true
  let hasError = false

  try {
    if (hasNickname) {
      const res = await api.post('/whatsapp/accounts/batch/nickname', {
        accounts: selectedAccounts.value,
        nickname: batchProfileForm.nickname.trim()
      })
      if (res.code !== 0) { ElMessage.error('修改昵称失败'); hasError = true }
      else ElMessage.success(`昵称修改已提交 (${selectedAccounts.value.length} 个账号)`)
    }

    if (hasAvatarGroup) {
      const res = await api.post('/whatsapp/accounts/batch/avatar-group', {
        accounts: selectedAccounts.value,
        group: batchProfileForm.avatarGroup
      })
      if (res.code !== 0) { ElMessage.error('修改头像失败'); hasError = true }
      else ElMessage.success(`头像修改已提交 (${selectedAccounts.value.length} 个账号)`)
    }

    if (hasAvatarFile) {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = (e) => resolve(e.target.result)
        reader.onerror = reject
        reader.readAsDataURL(avatarFile.value)
      })
      const uploadRes = await api.post('/avatar-materials/upload', {
        base64Content: base64,
        group: '临时'
      })
      if (uploadRes.code !== 0) { ElMessage.error('头像上传失败'); hasError = true }
      else {
        const res = await api.post('/whatsapp/accounts/batch/avatar', {
          accounts: selectedAccounts.value,
          imageUrl: uploadRes.data.fileUrl
        })
        if (res.code !== 0) { ElMessage.error('修改头像失败'); hasError = true }
        else ElMessage.success(`头像修改已提交 (${selectedAccounts.value.length} 个账号)`)
      }
    }

    if (hasImageUrl) {
      const res = await api.post('/whatsapp/accounts/batch/avatar', {
        accounts: selectedAccounts.value,
        imageUrl: batchProfileForm.imageUrl.trim()
      })
      if (res.code !== 0) { ElMessage.error('修改头像失败'); hasError = true }
      else ElMessage.success(`头像修改已提交 (${selectedAccounts.value.length} 个账号)`)
    }

    if (hasStatus) {
      const res = await api.post('/whatsapp/accounts/batch/status', {
        accounts: selectedAccounts.value,
        status: batchProfileForm.status.trim()
      })
      if (res.code !== 0) { ElMessage.error('修改状态失败'); hasError = true }
      else ElMessage.success(`状态修改已提交 (${selectedAccounts.value.length} 个账号)`)
    }

    if (!hasError) {
      showBatchProfileDialog.value = false
      batchProfileForm.nickname = ''
      batchProfileForm.avatarType = 'upload'
      batchProfileForm.imageUrl = ''
      batchProfileForm.avatarGroup = ''
      batchProfileForm.status = ''
      avatarFile.value = null
      avatarUploadRef.value?.clearFiles()
      selectedAccounts.value = []
      setTimeout(() => fetchAccounts(), 3000)
    }
  } catch (e) {
    ElMessage.error('操作失败: ' + (e.message || ''))
  } finally {
    batchProfileLoading.value = false
  }
}

// ============ 批量上线/下线 ============
const handleBatchOnline = async () => {
  if (selectedAccounts.value.length === 0) { ElMessage.warning('请先选择账号'); return }
  const offlineAccounts = selectedAccounts.value.filter(account => {
    const acc = accounts.value.find(a => a.account === account)
    return acc && (acc.status === 'offline' || acc.status === 'expired')
  })
  if (offlineAccounts.length === 0) { ElMessage.warning('选中的账号中没有离线账号'); return }
  batchOnlineLoading.value = true
  try {
    const res = await api.post('/whatsapp/accounts/batch/online', { accounts: offlineAccounts })
    if (res.code === 0) {
      ElMessage.success(`已加入上线队列： ${res.data.total} 个账号`)
      selectedAccounts.value = []
      setTimeout(() => fetchAccounts(), 5000)
    }
  } catch (e) {
    ElMessage.error('批量上线失败: ' + (e.message || ''))
  } finally {
    batchOnlineLoading.value = false
  }
}

const handleBatchOffline = async () => {
  if (selectedAccounts.value.length === 0) { ElMessage.warning('请先选择账号'); return }
  const onlineAccounts = selectedAccounts.value.filter(account => {
    const acc = accounts.value.find(a => a.account === account)
    return acc && (acc.status === 'online' || acc.status === 'normal')
  })
  if (onlineAccounts.length === 0) { ElMessage.warning('选中的账号中没有在线账号'); return }
  batchOfflineLoading.value = true
  try {
    const res = await api.post('/whatsapp/accounts/batch/offline', { accounts: onlineAccounts })
    if (res.code === 0) {
      ElMessage.success(`已加入下线队列： ${res.data.total} 个账号`)
      selectedAccounts.value = []
      setTimeout(() => fetchAccounts(), 3000)
    }
  } catch (e) {
    ElMessage.error('批量下线失败: ' + (e.message || ''))
  } finally {
    batchOfflineLoading.value = false
  }
}

const handleGroupOnline = async () => {
  if (!onlineGroup.value) { ElMessage.warning('请选择分组'); return }
  groupOnlineLoading.value = true
  try {
    const res = await api.post('/whatsapp/accounts/group-online', { group: onlineGroup.value })
    if (res.code === 0) {
      ElMessage.success('分组上线任务已提交')
      showGroupOnlineDialog.value = false
      onlineGroup.value = ''
      setTimeout(() => fetchAccounts(), 5000)
    }
  } catch (e) {
    ElMessage.error('分组上线失败: ' + (e.message || ''))
  } finally {
    groupOnlineLoading.value = false
  }
}

const handleGroupOffline = async () => {
  if (!offlineGroup.value) { ElMessage.warning('请选择分组'); return }
  groupOfflineLoading.value = true
  try {
    const res = await api.post('/whatsapp/accounts/group-offline', { group: offlineGroup.value })
    if (res.code === 0) {
      ElMessage.success('分组下线任务已提交')
      showGroupOfflineDialog.value = false
      offlineGroup.value = ''
      setTimeout(() => fetchAccounts(), 3000)
    }
  } catch (e) {
    ElMessage.error('分组下线失败: ' + (e.message || ''))
  } finally {
    groupOfflineLoading.value = false
  }
}

// ============ 单个账号操作 ============
const handleDelete = async (account) => {
  try {
    await ElMessageBox.confirm(`确定删除账号 ${account}？`, '提示', { type: 'warning' })
    const res = await whatsapp.deleteAccount(account)
    if (res.code === 0) { ElMessage.success('删除成功'); fetchAccounts(); fetchAccountGroups() }
  } catch (e) { }
}

const handleOnline = async (account) => {
  try {
    const res = await whatsapp.online(account)
    if (res.code === 0) { ElMessage.success('已加入上线队列，请稍候查看状态'); fetchAccounts() }
  } catch (e) { ElMessage.error(e.message || '上线失败') }
}

const handleOffline = async (account) => {
  try {
    const res = await whatsapp.offline(account)
    if (res.code === 0) { ElMessage.success('已加入下线队列，请稍候查看状态'); fetchAccounts() }
  } catch (e) { ElMessage.error('下线失败') }
}

// ============ 二维码 ============
// ✅ 封装真正执行请求的方法
const fetchQRCodeData = async () => {
  if (!currentQRAccount) return

  qrCode.value = ''
  qrErrorMsg.value = ''
  qrLoading.value = true

  try {
    const res = await whatsapp.getQRCodeLogin(currentQRAccount.account, {
      proxy: currentQRAccount.proxy || '',
      callbackurl: ''
    })

    // 判断是否真正拿到数据
    if (res.code === 0 && res.data?.qrCode) {
      qrCode.value = res.data.qrCode
    } else {
      // 记录后端返回的错误提示
      qrErrorMsg.value = res.message || '后端未返回二维码，请检查协议服状态'
    }
  } catch (e) {
    // 拦截器抛出的异常
    qrErrorMsg.value = e.message || '网络请求失败'
  } finally {
    qrLoading.value = false
  }
}

// ✅ 点击列表中的二维码按钮
const showQRCode = (row) => {
  currentQRAccount = row
  showQRDialog.value = true
  fetchQRCodeData()
}

// ✅ 点击弹窗内的“重试”按钮
const retryQRCode = () => {
  fetchQRCodeData()
}

const copyQRCode = () => {
  if (!qrCode.value) {
    ElMessage.warning('没有可复制的内容')
    return
  }
  copyToClipboard(qrCode.value, '已复制链接')
}

// ============ 导出凭证 ============
const handleExport = async (account) => {
  try {
    const res = await whatsapp.exportCreds(account)
    if (res.code === 0) {
      let credsData = res.data
      if (res.data && typeof res.data === 'object' && res.data.creds) credsData = res.data.creds
      const filename = `${account}_${Date.now()}.json`
      const blob = new Blob([JSON.stringify(credsData, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      ElMessage.success(`凭证 ${filename} 导出成功`)
    }
  } catch (e) {
    ElMessage.error('导出失败: ' + (e.message || ''))
  }
}

const handleBatchExport = async () => {
  if (selectedAccounts.value.length === 0) { ElMessage.warning('请先选择账号'); return }
  try {
    for (const account of selectedAccounts.value) {
      await handleExport(account)
      await new Promise(r => setTimeout(r, 500))
    }
    ElMessage.success(`已导出 ${selectedAccounts.value.length} 个凭证`)
    selectedAccounts.value = []
  } catch (e) {
    ElMessage.error('批量导出失败: ' + (e.message || ''))
  }
}

// ============ 清空重连队列 ============
const handleClearReconnectQueue = async () => {
  try {
    await ElMessageBox.confirm('确定清空重连队列？', '警告', { type: 'warning' })
    clearQueueLoading.value = true
    const res = await api.post('/system/reconnect/clear')
    if (res.code === 0) {
      const { count, members } = res.data
      ElMessage.success(`已清空 ${count} 个等待重连的账号`)
      if (members?.length > 0) ElMessage.info(`已清除: ${members.join(', ')}`)
    }
  } catch (e) {
    if (e !== 'cancel') ElMessage.error('清空失败: ' + (e.message || ''))
  } finally {
    clearQueueLoading.value = false
  }
}

// ============ 生命周期 ============
onMounted(() => {
  try { manualGroups.value = JSON.parse(localStorage.getItem(manualGroupStorageKey) || '[]') } catch { manualGroups.value = [] }
  fetchAccountGroups()
  fetchProxyGroups()
  fetchAvatarGroups()
  fetchAccounts()
})
</script>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}

.group-stat {
  padding: 4px 0;
}

.management-split { display:flex; gap:20px; align-items:flex-start; }
.group-panel { width:220px; flex:0 0 220px; padding:16px 12px; background:var(--surface); border:1px solid var(--line); border-radius:16px; }
.group-panel-title { display:flex; align-items:center; justify-content:space-between; padding:0 8px 12px; font-size:14px; font-weight:700; border-bottom:1px solid var(--line); }
.group-item { width:100%; display:flex; align-items:center; justify-content:space-between; margin-top:6px; padding:10px 9px; border:0; border-radius:9px; background:transparent; color:#687083; cursor:pointer; text-align:left; }
.group-item span { display:flex; align-items:center; gap:8px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }.group-item b { color:#9aa2af; font-size:12px; }.group-item:hover { background:#f7f8fb; }.group-item.active { background:#eef1ff; color:var(--primary); font-weight:600; }.management-main { flex:1; min-width:0; }
:global(.dark) .group-item { color:#c7ccd6; }.dark .group-item:hover { background:#2a303a; }.dark .group-item.active { background:#303b63; color:#b7c5ff; }
@media (max-width: 900px) { .management-split { flex-direction:column; }.group-panel { width:100%; flex-basis:auto; }.group-item { display:inline-flex; width:auto; min-width:150px; margin-right:5px; } }

.qr-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 250px;
  padding: 20px 0;
}

.qr-image-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.qr-container img {
  width: 250px;
  height: 250px;
  border: 2px solid #e4e7ed;
  border-radius: 8px;
}

.qr-tip {
  color: #999;
  font-size: 14px;
}

.qr-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: #999;
}

.qr-empty .el-icon {
  font-size: 48px;
}
</style>
