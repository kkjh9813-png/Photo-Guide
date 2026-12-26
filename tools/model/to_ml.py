# 물건 인식 모델을 아이폰용(Core ML)으로 바꿔 App/Models/Things.mlpackage에 저장한다
# 준비: pip install torch==2.7.0 coremltools==9.0 tflite numpy   실행: python tools/model/to_ml.py [저장할 곳]
# 이름 순서는 brain/detect/things.js의 NAMES에서 읽는다. 순서를 바꾸면 모델과 앱이 어긋난다. 새 이름은 맨 뒤에 넣는다
import json,re,sys,numpy as np,torch,coremltools as ct
from wrap import Things,LAB,HERE
OUT=sys.argv[1] if len(sys.argv)>1 else HERE+'../../App/Models/Things.mlpackage'
names=json.loads(re.search(r'NAMES = (\[.*?\]);',open(HERE+'../../brain/detect/things.js',encoding='utf8').read(),re.S)[1])
t=Things([LAB.index(n) for n in names]).eval()
tr=torch.jit.trace(t,torch.zeros(1,3,320,320),check_trace=False)
m=ct.convert(tr,inputs=[ct.ImageType('image',shape=(1,3,320,320),scale=1/128,bias=[-127/128]*3,color_layout=ct.colorlayout.RGB)],outputs=[ct.TensorType('found',dtype=np.float32)],minimum_deployment_target=ct.target.iOS17,compute_precision=ct.precision.FLOAT16,skip_model_load=True)
m.short_description='EfficientDet-Lite0 (COCO), Apache-2.0'
m.save(OUT)
print(len(names),'가지 물건 ->',OUT)
