import 'package:flutter/material.dart';
import 'dart:convert';
import '../services/api_config.dart';

class SearchPage extends StatefulWidget {
  const SearchPage({super.key});

  @override
  State<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends State<SearchPage> {
  final TextEditingController _searchController = TextEditingController();
  List<dynamic> _results = [];
  int _total = 0;
  bool _loading = false;
  bool _searched = false;
  int _currentPage = 1;
  final int _pageSize = 20;

  // 搜索范围：official / mine
  String _searchScope = 'official';
  // 搜索字段：all / content / answer
  String _searchField = 'all';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _doSearch({int page = 1}) async {
    final keyword = _searchController.text.trim();
    if (keyword.isEmpty) {
      setState(() {
        _results = [];
        _total = 0;
        _searched = false;
      });
      return;
    }

    setState(() {
      _loading = true;
      _currentPage = page;
    });

    try {
      final queryParams = <String, String>{
        'keyword': keyword,
        'scope': _searchScope,
        'searchField': _searchField,
        'page': page.toString(),
        'page_size': _pageSize.toString(),
      };

      final res = await ApiConfig.get('/api/questions', queryParams: queryParams);
      if (res['code'] == 200) {
        setState(() {
          _results = res['data'];
          _total = res['total'] ?? 0;
          _searched = true;
          _loading = false;
        });
      } else {
        setState(() {
          _results = [];
          _total = 0;
          _searched = true;
          _loading = false;
        });
      }
    } catch (e) {
      setState(() {
        _results = [];
        _total = 0;
        _searched = true;
        _loading = false;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('搜索失败: $e'), backgroundColor: Colors.red[400]),
        );
      }
    }
  }

  String _typeLabel(String? type) {
    switch (type) {
      case 'choice': return '选择题';
      case 'judge': return '判断题';
      case 'essay': return '场景题';
      default: return type ?? '';
    }
  }

  Color _typeColor(String? type) {
    switch (type) {
      case 'choice': return Colors.blue;
      case 'judge': return Colors.green;
      case 'essay': return Colors.orange;
      default: return Colors.grey;
    }
  }

  String _fieldLabel(String field) {
    switch (field) {
      case 'content': return '题目';
      case 'answer': return '答案';
      default: return '全部';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('🔍 搜索'),
        elevation: 0,
      ),
      body: Column(
        children: [
          // 搜索框区域
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.surface,
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withOpacity(0.05),
                  blurRadius: 4,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Column(
              children: [
                // 搜索输入框
                TextField(
                  controller: _searchController,
                  decoration: InputDecoration(
                    hintText: '输入关键词搜索题目内容或答案...',
                    prefixIcon: const Icon(Icons.search),
                    suffixIcon: _searchController.text.isNotEmpty
                        ? IconButton(
                            icon: const Icon(Icons.clear),
                            onPressed: () {
                              _searchController.clear();
                              setState(() {
                                _results = [];
                                _total = 0;
                                _searched = false;
                              });
                            },
                          )
                        : null,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    filled: true,
                    fillColor: Theme.of(context).colorScheme.surfaceContainerHighest.withOpacity(0.3),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                  ),
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) => _doSearch(),
                  onChanged: (val) => setState(() {}),
                ),
                const SizedBox(height: 12),
                // 筛选行
                Row(
                  children: [
                    // 搜索范围
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.grey.shade300),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: _searchScope,
                          isDense: true,
                          style: const TextStyle(fontSize: 14, color: Colors.black87),
                          items: const [
                            DropdownMenuItem(value: 'official', child: Text('官方题库')),
                            DropdownMenuItem(value: 'mine', child: Text('我的题库')),
                          ],
                          onChanged: (val) {
                            if (val != null) {
                              setState(() => _searchScope = val);
                            }
                          },
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    // 搜索字段
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.grey.shade300),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: _searchField,
                          isDense: true,
                          style: const TextStyle(fontSize: 14, color: Colors.black87),
                          items: const [
                            DropdownMenuItem(value: 'all', child: Text('全部')),
                            DropdownMenuItem(value: 'content', child: Text('题目')),
                            DropdownMenuItem(value: 'answer', child: Text('答案')),
                          ],
                          onChanged: (val) {
                            if (val != null) {
                              setState(() => _searchField = val);
                            }
                          },
                        ),
                      ),
                    ),
                    const Spacer(),
                    // 搜索按钮
                    FilledButton.icon(
                      onPressed: _loading ? null : () => _doSearch(),
                      icon: _loading
                          ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Icon(Icons.search, size: 18),
                      label: const Text('搜索'),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // 结果信息
          if (_searched && _total > 0)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              alignment: Alignment.centerLeft,
              child: Text(
                '找到 $_total 条结果',
                style: TextStyle(fontSize: 13, color: Colors.grey[600]),
              ),
            ),

          // 搜索结果
          Expanded(
            child: _buildBody(),
          ),

          // 分页
          if (_total > _pageSize)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  IconButton(
                    onPressed: _currentPage > 1 ? () => _doSearch(page: _currentPage - 1) : null,
                    icon: const Icon(Icons.chevron_left),
                  ),
                  Text('$_currentPage / ${(_total / _pageSize).ceil()}'),
                  IconButton(
                    onPressed: _currentPage < (_total / _pageSize).ceil()
                        ? () => _doSearch(page: _currentPage + 1)
                        : null,
                    icon: const Icon(Icons.chevron_right),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (!_searched) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.search, size: 80, color: Colors.grey[300]),
            const SizedBox(height: 16),
            Text('输入关键词开始搜索', style: TextStyle(fontSize: 16, color: Colors.grey[500])),
          ],
        ),
      );
    }

    if (_results.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.search_off, size: 80, color: Colors.grey[300]),
            const SizedBox(height: 16),
            Text('未找到匹配的题目', style: TextStyle(fontSize: 16, color: Colors.grey[500])),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      itemCount: _results.length,
      itemBuilder: (context, index) {
        final q = _results[index];
        return _SearchResultCard(
          question: q,
          typeLabel: _typeLabel(q['type']),
          typeColor: _typeColor(q['type']),
        );
      },
    );
  }
}

/// 搜索结果卡片
class _SearchResultCard extends StatefulWidget {
  final Map<String, dynamic> question;
  final String typeLabel;
  final Color typeColor;

  const _SearchResultCard({
    required this.question,
    required this.typeLabel,
    required this.typeColor,
  });

  @override
  State<_SearchResultCard> createState() => _SearchResultCardState();
}

class _SearchResultCardState extends State<_SearchResultCard> {
  bool _showAnswer = false;

  @override
  Widget build(BuildContext context) {
    final q = widget.question;
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      elevation: 1,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () => setState(() => _showAnswer = !_showAnswer),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 标签行
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: widget.typeColor.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      widget.typeLabel,
                      style: TextStyle(fontSize: 12, color: widget.typeColor, fontWeight: FontWeight.w600),
                    ),
                  ),
                  if (q['module_name'] != null) ...[
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: Colors.grey.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        q['module_name'],
                        style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                      ),
                    ),
                  ],
                  const Spacer(),
                  Text(
                    'ID: ${q['id']}',
                    style: TextStyle(fontSize: 11, color: Colors.grey[400]),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              // 题目内容
              Text(
                q['content'] ?? '',
                style: const TextStyle(fontSize: 15, height: 1.6, color: Colors.black87),
              ),
              // 选择题选项
              if (q['type'] == 'choice' && q['options'] != null)
                _buildOptions(q['options']),
              // 答案区域
              if (_showAnswer) ...[
                const Divider(height: 20),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF0F9EB),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: const Color(0xFFE1F3D8)),
                  ),
                  child: Row(
                    children: [
                      const Text('答案：', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: Color(0xFF67C23A))),
                      Expanded(
                        child: Text(
                          q['answer'] ?? '',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Color(0xFF67C23A)),
                        ),
                      ),
                    ],
                  ),
                ),
              ] else ...[
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerRight,
                  child: Text(
                    '点击显示答案',
                    style: TextStyle(fontSize: 13, color: Colors.grey[400]),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildOptions(dynamic optionsData) {
    Map<String, dynamic> options;
    try {
      if (optionsData is String) {
        options = json.decode(optionsData);
      } else {
        options = Map<String, dynamic>.from(optionsData);
      }
    } catch (_) {
      return const SizedBox.shrink();
    }

    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Wrap(
        spacing: 10,
        runSpacing: 6,
        children: options.entries.map((e) {
          return Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: Colors.grey.withOpacity(0.08),
              borderRadius: BorderRadius.circular(6),
            ),
            child: Text(
              '${e.key}. ${e.value}',
              style: const TextStyle(fontSize: 13, color: Colors.black54),
            ),
          );
        }).toList(),
      ),
    );
  }
}
