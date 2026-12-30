# 처음 가중치와 더 학습한 가중치를 섞는다. python mix.py 학습한것.pt 비율 저장.pt
import sys; sys.path.insert(0,'py')
import torch
from ssd import SSD
b=dict(SSD().named_buffers()); t=torch.load(sys.argv[1]); a=float(sys.argv[2]); torch.save({k:b[k]*(1-a)+v*a for k,v in t.items()},sys.argv[3])
