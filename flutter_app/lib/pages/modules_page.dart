import 'package:flutter/material.dart';
import 'dart:convert';
import '../services/api_config.dart';
import 'questions_page.dart';
import 'feedback_page.dart';

/// 分组颜色映射
const Map<String, Color> _groupColors = {
  'MySQL': Color(0xFF409EFF),
  '网络协议': Color(0xFF67C23A),
  '接口测试': Color(0xFFE6A23C),
  '测试基础': Color(0xFFF56C6C),
  'Linux': Color(0xFF909399),
  'Python': Color(0xFFD63384),
  'UI自动化': Color(0xFF19A974),
  'App测试': Color(0xFF8854D0),
  'AI测试': Color(0xFFEB3B5A),
  '面试': Color(0xFF3867D6),
  '公司': Color(0xFF20BF6B),
  '其他': Color(0xFFC0C4CC),
};

/// 分组图标映射
const Map<String, IconData> _groupIcons = {
  'MySQL': Icons.storage,
  '网络协议': Icons.language,
  '接口测试': Icons.api,
  '测试基础': Icons.science,
  'Linux': Icons.terminal,
  'Python': Icons.code,
  'UI自动化': Icons.web,
  'App测试': Icons.phone_android,
  'AI测试': Icons.psychology,
  '面试': Icons.record_voice_over,
  '公司': Icons.business,
  '其他': Icons.folder_open,
};

class ModulesPage extends StatefulWidget {
  const ModulesPage({super.key});

  @override
  State<ModulesPage> createState() => _ModulesPageState();
}

class _ModulesPageState extends State<ModulesPage> {
  List<dynamic> _modules = [];
  bool _loading = true;
  String? _error;
  // 模块熟练度统计缓存 { module_id: stats }
  Map<int, Map<String, dynamic>> _masteryStats = {};

  @override
  void initState() {
    super.initState();
    _fetchModules();
  }

  Future<void> _fetchModules() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ApiConfig.get('/api/modules');
      if (res['code'] == 200) {
        final modules = res['data'] as List<dynamic>;
        setState(() {
          _modules = modules;
          _loading = false;
        });
        // 已登录用户获取熟练度统计
        final token = ApiConfig.getToken();
        if (token != null) {
          _fetchMasteryStats();
        }
      } else {
        setState(() {
          _error = '加载失败: ${res['message']}';
          _loading = false;
        });
      }
    } catch (e) {
      setState(() {
        _error = '网络错误: $e';
        _loading = false;
      });
    }
  }

  /// 获取各模块熟练度统计
  Future<void> _fetchMasteryStats() async {
    try {
      final res = await ApiConfig.get('/api/mastery/module-stats');
      if (res['code'] == 200) {
        final data = res['data'] as List<dynamic>;
        final statsMap = <int, Map<String, dynamic>>{};
        for (final item in data) {
          if (item is Map<String, dynamic>) {
            final moduleId = (item['module_id'] as num).toInt();
            statsMap[moduleId] = item;
          }
        }
        if (mounted) {
          setState(() {
            _masteryStats = statsMap;
          });
        }
      }
    } catch (e) {
      // 静默失败，不影响模块列表显示
      debugPrint('获取熟练度统计失败: $e');
    }
  }

  /// 获取模块的进度百分比
  double _getProgressPercent(Map<String, dynamic>? stats) {
    if (stats == null) return 0;
    final total = (stats['total_questions'] as num?)?.toDouble() ?? 0;
    final evaluated = (stats['evaluated_questions'] as num?)?.toDouble() ?? 0;
    if (total == 0) return 0;
    return evaluated / total;
  }

  /// 获取未评价题目数
  int _getUnratedCount(Map<String, dynamic>? stats) {
    if (stats == null) return 0;
    final total = (stats['total_questions'] as num?)?.toInt() ?? 0;
    final evaluated = (stats['evaluated_questions'] as num?)?.toInt() ?? 0;
    return total - evaluated;
  }

  /// 根据进度获取进度条颜色
  Color _getProgressColor(double pct) {
    if (pct >= 0.8) return const Color(0xFF67C23A);
    if (pct >= 0.5) return const Color(0xFF409EFF);
    if (pct >= 0.2) return const Color(0xFFE6A23C);
    return const Color(0xFFC0C4CC);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('刷题系统'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _fetchModules,
          ),
          IconButton(
            icon: const Icon(Icons.mail_outline),
            tooltip: '建议反馈',
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (context) => const FeedbackPage()),
              );
            },
          ),
        ],
      ),
      body: _buildBody(),
    );
  }

  /// 按 group_name 对模块进行分组
  Map<String, List<dynamic>> _groupModules() {
    final groups = <String, List<dynamic>>{};
    for (final module in _modules) {
      final groupName = module['group_name'] as String? ?? '其他';
      groups.putIfAbsent(groupName, () => []);
      groups[groupName]!.add(module);
    }
    // 按预定义顺序排序分组
    final orderedGroups = <String, List<dynamic>>{};
    final predefinedOrder = ['MySQL', '网络协议', '接口测试', '测试基础', 'Linux', 'Python', 'UI自动化', 'App测试', 'AI测试', '面试', '公司', '其他'];
    for (final key in predefinedOrder) {
      if (groups.containsKey(key)) {
        orderedGroups[key] = groups[key]!;
      }
    }
    // 添加未在预定义列表中的分组
    for (final entry in groups.entries) {
      if (!orderedGroups.containsKey(entry.key)) {
        orderedGroups[entry.key] = entry.value;
      }
    }
    return orderedGroups;
  }

  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 64, color: Colors.grey),
            const SizedBox(height: 16),
            Text(_error!, style: const TextStyle(color: Colors.grey)),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: _fetchModules,
              icon: const Icon(Icons.refresh),
              label: const Text('重试'),
            ),
          ],
        ),
      );
    }
    if (_modules.isEmpty) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.inbox, size: 64, color: Colors.grey),
            SizedBox(height: 16),
            Text('暂无模块', style: TextStyle(color: Colors.grey, fontSize: 16)),
          ],
        ),
      );
    }

    final grouped = _groupModules();
    final groupEntries = grouped.entries.toList();

    return RefreshIndicator(
      onRefresh: _fetchModules,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: groupEntries.length + _modules.length, // 每个分组标题 + 每个模块
        itemBuilder: (context, index) {
          // 计算当前是第几个分组
          int cumCount = 0;
          for (int g = 0; g < groupEntries.length; g++) {
            final groupName = groupEntries[g].key;
            final modules = groupEntries[g].value;
            // 分组标题
            if (index == cumCount) {
              return _buildGroupHeader(groupName);
            }
            cumCount += 1; // 标题占1个位置
            // 模块卡片
            if (index < cumCount + modules.length) {
              final moduleIndex = index - cumCount;
              final module = modules[moduleIndex];
              return _buildModuleCard(module, groupName);
            }
            cumCount += modules.length;
          }
          return const SizedBox.shrink();
        },
      ),
    );
  }

  /// 构建分组标题
  Widget _buildGroupHeader(String groupName) {
    final color = _groupColors[groupName] ?? const Color(0xFFC0C4CC);
    final icon = _groupIcons[groupName] ?? Icons.folder_open;
    return Padding(
      padding: const EdgeInsets.only(top: 8, bottom: 8, left: 4),
      child: Row(
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon, size: 16, color: color),
          ),
          const SizedBox(width: 8),
          Text(
            groupName,
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Container(height: 1, color: color.withOpacity(0.15)),
          ),
        ],
      ),
    );
  }

  /// 构建模块卡片
  Widget _buildModuleCard(dynamic module, String groupName) {
    final moduleId = module['id'] as int;
    final stats = _masteryStats[moduleId];
    final progressPct = _getProgressPercent(stats);
    final progressColor = _getProgressColor(progressPct);
    final groupColor = _groupColors[groupName] ?? const Color(0xFFC0C4CC);
    final groupIcon = _groupIcons[groupName] ?? Icons.folder_open;

    return Card(
      margin: const EdgeInsets.only(bottom: 10, left: 4, right: 4),
      elevation: 1,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: groupColor.withOpacity(0.12)),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => QuestionsPage(
                moduleId: moduleId,
                moduleName: module['name'],
              ),
            ),
          );
        },
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 标题行
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: groupColor.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(groupIcon, color: groupColor, size: 20),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          module['name'] ?? '未命名模块',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF303133),
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        if ((module['description'] as String?)?.isNotEmpty == true) ...[
                          const SizedBox(height: 1),
                          Text(
                            module['description'] ?? '',
                            style: const TextStyle(
                              color: Color(0xFF909399),
                              fontSize: 11,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(width: 4),
                  Icon(Icons.chevron_right, color: Colors.grey[400], size: 18),
                ],
              ),

              // 进度条和统计
              if (stats != null) ...[
                const SizedBox(height: 10),
                ClipRRect(
                  borderRadius: BorderRadius.circular(3),
                  child: LinearProgressIndicator(
                    value: progressPct,
                    backgroundColor: const Color(0xFFE4E7ED),
                    valueColor: AlwaysStoppedAnimation<Color>(progressColor),
                    minHeight: 5,
                  ),
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 3,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    _buildStatChip('✓ ${stats!['stats']['known']}', const Color(0xFF67C23A)),
                    _buildStatChip('◐ ${stats['stats']['vague']}', const Color(0xFF409EFF)),
                    _buildStatChip('△ ${stats['stats']['unfamiliar']}', const Color(0xFFE6A23C)),
                    _buildStatChip('○ ${_getUnratedCount(stats)}', const Color(0xFFC0C4CC)),
                    Padding(
                      padding: const EdgeInsets.only(left: 2),
                      child: Text(
                        '共 ${stats['total_questions']} 题',
                        style: const TextStyle(color: Color(0xFF909399), fontSize: 11),
                      ),
                    ),
                  ],
                ),
              ],

              if (stats == null) ...[
                const SizedBox(height: 6),
                Text(
                  '共 ${module['question_count'] ?? '?'} 题',
                  style: const TextStyle(color: Color(0xFF909399), fontSize: 11),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  /// 构建统计标签
  Widget _buildStatChip(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
