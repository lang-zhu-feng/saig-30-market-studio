# 江风市集 · 模型与外部服务

## 不安装模型也能开店

Node.js 24 自带 SQLite。三句话提取、风险词检查、本地查价与有限追问、选购合计、地图绘制、库存问询和二维码均在本机处理，无需权重或 API。规则见 business.cjs、web08/rules.js 和 quote.cjs。服务启动不会自动下载模型或发送问题。模型仅作可选增强。

## 本机中文识别

- **Paraformer** 使用 k2-fsa 的 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 发布包 [sherpa-onnx-paraformer-zh-small-2024-03-09.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-paraformer-zh-small-2024-03-09.tar.bz2)。仅使用 16 kHz 中文离线识别的 INT8 权重与词表。本地压缩包说明指向 [crazyant 量化版](https://www.modelscope.cn/models/crazyant/speech_paraformer_asr_nat-zh-cn-16k-common-vocab8358-onnx/summary)。据已有[来源核验](语音模型安装.md)，[原模型](https://modelscope.cn/models/damo/speech_paraformer_asr_nat-zh-cn-16k-common-vocab8358-tensorflow1/summary) 标为 Apache-2.0，转换版许可字段为空。转换权重再分发授权未确认，源码不包含权重。
- **安装** 使用 Windows x64、64 位 CPython 3.12 和 pip。令 python 在 PATH 中可用，或将 PYTHON_EXE 设为该解释器的路径。主动运行「安装依赖与模型.cmd」才会下载并校验。离线安装见[压缩包与 wheel 步骤](语音模型安装.md)。install_model.py 核对压缩包 SHA-256 `da92b3db5218c5be53aad53e57d1b6e63e7fc98a0e054fbdd6dbe18e9c6b1450`，校验 model/model.int8.onnx、model/tokens.txt、model/README.md 并试加载。运行依赖位于 vendor 或当前解释器，版本及哈希见 requirements.txt。推理库 [sherpa-onnx 2.0.4](https://pypi.org/project/sherpa-onnx/2.0.4/) 和 [sherpa-onnx-core 2.0.4](https://pypi.org/project/sherpa-onnx-core/2.0.4/) 使用 Apache-2.0，[NumPy 2.3.5](https://pypi.org/project/numpy/2.3.5/) 使用 BSD-3-Clause。
- **Windows 中文听写** 使用 voice.ps1 调用微软 [System.Speech](https://learn.microsoft.com/dotnet/api/system.speech.recognition.speechrecognitionengine) 和系统中文语音包，版本与许可随 Windows，不另附权重。麦克风仅在允许后录音，每句最多 9 秒，交本机识别，不保留音频。无权限、无语言包或识别错误时可手动输入并校对。发布后的原话会作为店铺历史留在本机库。

## 可选 DeepSeek 问答

提供方为 [DeepSeek](https://api-docs.deepseek.com/zh-cn/)，调用 [Chat Completions](https://api-docs.deepseek.com/zh-cn/api/create-chat-completion) 和 JSON 输出。deepseek_local.py 默认请求 `deepseek-flash`，08 记录中的返回型号也是该名称。SAIG_DS_MODEL 可设为提供方当前支持的兼容型号。服务使用受提供方条款和配额约束，API 别名可能变化，无法据此确认底层权重修订。未在本地部署或分发 DeepSeek 权重。

本机 Python 使用标准库。服务优先读取 DEEPSEEK_API_KEY 或使用「设置DeepSeek.cmd」保存的当前 Windows 用户 DPAPI 加密凭据。修改进程变量后重启。无需向顾客提供凭据。切勿把密钥、配置文件、库或运行目录上传。09 复验没有外发模型请求。

仅对已授权的非敏感虚构店和内置虚构样例开放，顾客还须明确勾选同意。店名、时间、取货、商品名、单价、单位、清单、问题和最近最多三轮历史可送至模型。真实营业保持关闭。不要输入个人信息、坐标或真实地址。问路使用本机店务补充，金额由服务端复算。模型缺失、超时、未配置或回复无效时显示失败，允许重发或手动切回本地。

## 地图和二维码

底图来自 OpenFreeMap、OpenMapTiles 与 OpenStreetMap 贡献者，瓦片和派生街道数据按 ODbL 提供，详见[地图来源](web08/地图来源.md)。显示地图无需在线瓦片服务。定位需本人发起，设备位置不进入服务器或模型。点击[高德地图 URI](https://lbs.amap.com/api/uri-api/summary) 才打开外部地图，仅传摊位终点，不传测距起点。二维码使用本地 qrcode-generator 2.0.4（MIT），独立验码用 jsQR 1.4.0（Apache-2.0）。