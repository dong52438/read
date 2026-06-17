import 'package:flutter/material.dart';
import 'dart:convert';
import '../services/api_config.dart';

class ProgressPage extends StatefulWidget {
  const ProgressPage({super.key});

  @override
  State<ProgressPage> createState() => _ProgressPageState();
}

class _ProgressPageState extends State<ProgressPage> {
  Map<String, dynamic> _stats = {};
  List<dynamic> _progress = [];
  List<dynamic> _history = [];
  List<dynamic> _leaderboard = [];
  bool _loading = true;
  bool _leaderboardLoading = false;
  String? _error;
  String? _leaderboardError;

  @override
  void initState() {
    super.initState();
    _fetchData();
    _fetchLeaderboard();
  }

  Future<void> _fetchData() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final statsRes = await ApiConfig.get('/api/answers/stats');
      final progressRes = await ApiConfig.get('/api/answers/progress');
      final historyRes = await ApiConfig.get('/api/answers/history', queryParams: {'page': '1', 'page_size': '10'});

      if (statsRes['code'] == 200 && progressRes['code'] == 200 && historyRes['code'] == 200) {
        setState(() {
          _stats = statsRes['data']['overall'];
          _progress = progressRes['data'];
          _history = historyRes['data']['records'] ?? [];
          _loading = false;
        });
      } else {
        setState(() {
          _error = '加载失败';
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

  /// 获取做题排行榜
  Future<void> _fetchLeaderboard() async {
    final token = ApiConfig.getToken();
    if (token == null) return;
    setState(() => _leaderboardLoading = true);
    try {
      final res = await ApiConfig.get('/api/answers/leaderboard');
      if (res['code'] == 200) {
        setState(() {
          _leaderboard = res['data'] as List<dynamic>;
          _leaderboardLoading = false;
        });
      } else {
        setState(() {
          _leaderboardError = '加载失败';
          _leaderboardLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _leaderboardError = '网络错误';
        _leaderboardLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('学习进度'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _fetchData),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_loading) return const Center(child: CircularProgressIndicator());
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
              onPressed: _fetchData,
              icon: const Icon(Icons.refresh),
              label: const Text('重试'),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _fetchData,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // 总体统计
          Row(
            children: [
              _buildStatCard('总答题数', '${_stats['total_answers'] ?? 0}', Colors.blue),
              const SizedBox(width: 12),
              _buildStatCard('正确数', '${_stats['correct_count'] ?? 0}', Colors.green),
              const SizedBox(width: 12),
              _buildStatCard('正确率', '${_stats['accuracy'] ?? 0}%', Colors.orange),
            ],
          ),
          const SizedBox(height: 24),

          // 各模块进度
          const Text('各模块进度', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          if (_progress.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: Text('暂无学习数据', style: TextStyle(color: Colors.grey))),
              ),
            )
          else
            ...(_progress as List).map((item) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(item['module_name'] ?? '', style: const TextStyle(fontWeight: FontWeight.w500)),
                            Text(
                              '${item['answered_questions']}/${item['total_questions']}题 (${item['accuracy']}%)',
                              style: const TextStyle(color: Colors.grey, fontSize: 13),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            value: (item['total_questions'] ?? 0) > 0
                                ? (item['answered_questions'] ?? 0) / (item['total_questions'] ?? 1)
                                : 0,
                            backgroundColor: Colors.grey[200],
                            minHeight: 8,
                          ),
                        ),
                      ],
                    ),
                  ),
                )),

          const SizedBox(height: 24),

          // 最近答题
          const Text('最近答题', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          if (_history.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: Text('暂无答题记录', style: TextStyle(color: Colors.grey))),
              ),
            )
          else
            ...(_history as List).map((item) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(
                      item['question_content'] ?? '',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    subtitle: Text(
                      '你的答案: ${item['selected_answer']} | 正确: ${item['correct_answer']}',
                      style: const TextStyle(fontSize: 12),
                    ),
                    trailing: Icon(
                      item['is_correct'] == 1 ? Icons.check_circle : Icons.cancel,
                      color: item['is_correct'] == 1 ? Colors.green : Colors.red,
                    ),
                  ),
                )),
                ]),
          const SizedBox(height: 24),

          // 做题排行榜
          _buildLeaderboardSection(),
        ],
      ),
    );
  }

  /// 构建排行榜区域
  Widget _buildLeaderboardSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text('做题排行榜', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            const Spacer(),
            if (_leaderboardLoading)
              const SizedBox(
                width: 16, height: 16,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            else
              IconButton(
                icon: const Icon(Icons.refresh, size: 18),
                onPressed: _fetchLeaderboard,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
              ),
          ],
        ),
        const SizedBox(height: 12),
        if (_leaderboardError != null)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Center(
                child: Column(
                  children: [
                    const Icon(Icons.error_outline, size: 32, color: Colors.grey),
                    const SizedBox(height: 8),
                    Text('排行榜加载失败', style: TextStyle(color: Colors.grey[500])),
                  ],
                ),
              ),
            ),
          )
        else if (_leaderboard.isEmpty && !_leaderboardLoading)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Center(
                child: Column(
                  children: [
                    const Icon(Icons.emoji_events, size: 40, color: Colors.grey),
                    const SizedBox(height: 8),
                    Text('暂无排行数据', style: TextStyle(color: Colors.grey[500])),
                  ],
                ),
              ),
            ),
          )
        else
          ...(_leaderboard as List).map((item) => _buildLeaderboardItem(item)),
      ],
    );
  }

  /// 构建排行榜单条
  Widget _buildLeaderboardItem(dynamic item) {
    final rank = item['rank'] as int;
    final isMe = item['is_me'] == true;
    final nickname = item['nickname'] as String? ?? '匿名用户';
    final answerCount = item['answer_count'] as int? ?? 0;
    final accuracy = item['accuracy'] as num? ?? 0;

    // 排名颜色
    Color rankColor;
    IconData? rankIcon;
    if (rank == 1) {
      rankColor = const Color(0xFFFFD700); // 金
      rankIcon = Icons.emoji_events;
    } else if (rank == 2) {
      rankColor = const Color(0xFFC0C0C0); // 银
      rankIcon = Icons.emoji_events;
    } else if (rank == 3) {
      rankColor = const Color(0xFFCD7F32); // 铜
      rankIcon = Icons.emoji_events;
    } else {
      rankColor = const Color(0xFF909399);
    }

    return Card(
      margin: const EdgeInsets.only(bottom: 6),
      color: isMe ? const Color(0xFFF0F5FF) : null,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: isMe
            ? const BorderSide(color: Color(0xFF409EFF), width: 1)
            : BorderSide.none,
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Row(
          children: [
            // 排名
            SizedBox(
              width: 32,
              child: rankIcon != null
                  ? Icon(rankIcon, color: rankColor, size: 22)
                  : Text(
                      '$rank',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: rankColor,
                      ),
                    ),
            ),
            const SizedBox(width: 8),
            // 头像占位
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: isMe
                    ? const Color(0xFF409EFF).withOpacity(0.15)
                    : const Color(0xFFC0C4CC).withOpacity(0.2),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Center(
                child: Text(
                  nickname.isNotEmpty ? nickname[0] : '?',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: isMe ? const Color(0xFF409EFF) : const Color(0xFF606266),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            // 昵称
            Expanded(
              child: Row(
                children: [
                  Text(
                    nickname,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: isMe ? FontWeight.w600 : FontWeight.normal,
                      color: isMe ? const Color(0xFF409EFF) : const Color(0xFF303133),
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (isMe) ...[
                    const SizedBox(width: 4),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                      decoration: BoxDecoration(
                        color: const Color(0xFF409EFF).withOpacity(0.1),
                        borderRadius: BorderRadius.circular(3),
                      ),
                      child: const Text(
                        '我',
                        style: TextStyle(fontSize: 10, color: Color(0xFF409EFF), fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            // 答题数
            Text(
              '$answerCount 题',
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: Color(0xFF303133),
              ),
            ),
            const SizedBox(width: 8),
            // 正确率
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: accuracy >= 80
                    ? const Color(0xFF67C23A).withOpacity(0.1)
                    : accuracy >= 50
                        ? const Color(0xFFE6A23C).withOpacity(0.1)
                        : const Color(0xFFC0C4CC).withOpacity(0.1),
                borderRadius: BorderRadius.circular(4),
              ),
              child: Text(
                '$accuracy%',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: accuracy >= 80
                      ? const Color(0xFF67C23A)
                      : accuracy >= 50
                          ? const Color(0xFFE6A23C)
                          : const Color(0xFF909399),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatCard(String label, String value, Color color) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 12),
          child: Column(
            children: [
              Text(value, style: TextStyle(fontSize: 28, fontWeight: FontWeight.bold, color: color)),
              const SizedBox(height: 4),
              Text(label, style: const TextStyle(color: Colors.grey, fontSize: 13)),
            ],
          ),
        ),
      ),
    );
  }
}
