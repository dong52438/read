import 'dart:convert';
import 'package:http/http.dart' as http;

/// API配置
class ApiConfig {
  /// 是否使用内网穿透模式
  /// 设为 true 时使用 tunnelBaseUrl，设为 false 时使用本地地址
  static const bool useTunnel = false;

  /// 内网穿透公网地址（ngrok 等工具生成的地址）
  /// 使用内网穿透时，请将此地址替换为 ngrok 提供的公网地址
  /// 例如: 'https://xxxx-xxx-xxx.ngrok-free.app'
  static const String tunnelBaseUrl = 'https://your-ngrok-url.ngrok-free.app';

  /// 后端服务地址（自动根据模式选择）
  /// - 内网穿透模式: 使用 tunnelBaseUrl
  /// - Android模拟器: 使用 10.0.2.2 访问宿主机
  /// - iOS模拟器: 使用 localhost
  /// - 真机: 使用电脑的局域网IP地址
  static String get baseUrl {
    if (useTunnel) {
      return tunnelBaseUrl;
    }
    return 'http://10.0.2.2:3000';
  }

  /// 通用请求头
  static Map<String, String> headers({String? token}) {
    final h = <String, String>{
      'Content-Type': 'application/json',
    };
    if (token != null) {
      h['Authorization'] = 'Bearer $token';
    }
    return h;
  }

  /// 获取存储的token
  static String? getToken() {
    // 简单实现：使用静态变量存储
    return _token;
  }

  static String? _token;

  static void setToken(String? token) {
    _token = token;
  }

  /// 通用GET请求
  static Future<Map<String, dynamic>> get(String path, {Map<String, String>? queryParams, String? token}) async {
    final uri = Uri.parse('$baseUrl$path').replace(queryParameters: queryParams);
    final response = await http.get(uri, headers: headers(token: token ?? _token));
    return json.decode(response.body);
  }

  /// 通用POST请求
  static Future<Map<String, dynamic>> post(String path, {Map<String, dynamic>? body, String? token}) async {
    final uri = Uri.parse('$baseUrl$path');
    final response = await http.post(
      uri,
      headers: headers(token: token ?? _token),
      body: body != null ? json.encode(body) : null,
    );
    return json.decode(response.body);
  }

  /// 通用DELETE请求
  static Future<Map<String, dynamic>> delete(String path, {String? token}) async {
    final uri = Uri.parse('$baseUrl$path');
    final response = await http.delete(
      uri,
      headers: headers(token: token ?? _token),
    );
    return json.decode(response.body);
  }
}
