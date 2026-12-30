import sys; sys.path.insert(0,'py')
import torch,numpy as np,coremltools as ct
from ssd import SSD
m=SSD().eval()
if len(sys.argv)>2: print(m.load_state_dict(torch.load(sys.argv[2]),strict=False))
tr=torch.jit.trace(m,torch.zeros(1,3,300,300),check_trace=False)
c=ct.convert(tr,inputs=[ct.ImageType('image',shape=(1,3,300,300),scale=1/127.5,bias=[-1]*3,color_layout=ct.colorlayout.RGB)],outputs=[ct.TensorType('found',dtype=np.float32)],minimum_deployment_target=ct.target.iOS17,compute_precision=ct.precision.FLOAT16,skip_model_load=True)
c.short_description='SSD MobileNetV2 (Open Images V4), Apache-2.0'; c.save(sys.argv[1])
