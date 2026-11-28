/* ═══════════════════════════════════════
   StudyHub — Sample ML / DL / RAG Research Seed
   ═══════════════════════════════════════ */

const SeedData = (() => {
  function getSampleStudy() {
    return {
      subjects: [
        {
          id: 'subj-ml',
          name: 'Machine Learning',
          color: '#4CAF50',
          playlists: [
            {
              id: 'pl-ml-campusx',
              url: 'https://www.youtube.com/playlist?list=PLKnIA16_Rmvbr7zKYQuBfsVkjoLcJgxHH',
              title: '100 Days of Machine Learning (CampusX)',
              videos: [
                { id: Storage.uuid(), videoId: 'ZftI2fEz0Fw', title: 'Module 1: ML Foundations, Types & MLDLC (Days 1–10)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 2: Tensors, Setup & Data Acquisition — CSV/JSON/API/SQL (Days 11–18)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 3: Exploratory Data Analysis — Univariate, Bivariate, Multivariate (Days 19–25)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 4: Feature Engineering — Imputation, Encoding, Scaling, Outliers (Days 26–45)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 5: Feature Selection & Dimensionality Reduction — PCA, LDA, t-SNE (Days 46–55)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 6: Regression — OLS, Gradient Descent, Ridge, Lasso, ElasticNet (Days 56–70)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 7: Classification — Logistic, Metrics, KNN, SVM, Naive Bayes, Trees (Days 71–85)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 8: Ensemble Learning — Bagging, Random Forest, AdaBoost, GBM, XGBoost (Days 86–95)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 9: Unsupervised Learning — K-Means, Hierarchical, DBSCAN (Days 96–98)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Module 10: Scikit-Learn Pipelines & End-to-End Deployment (Days 99–100)', completed: false, revision: false, notes: '' }
              ]
            }
          ],
          materials: [
            {
              id: Storage.uuid(),
              title: 'Open Problems in Machine Unlearning for AI Safety (arXiv:2501.04952)',
              url: 'https://arxiv.org/abs/2501.04952',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Unsolved problem: How to reliably erase dangerous/private knowledge without degrading general utility or letting models relearn it.'
            },
            {
              id: Storage.uuid(),
              title: 'Towards Reliable Forgetting: Survey on Machine Unlearning Verification (arXiv:2506.15115)',
              url: 'https://arxiv.org/abs/2506.15115',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Open challenge: Lightweight proofs & verification benchmarks that data was genuinely unlearned.'
            },
            {
              id: Storage.uuid(),
              title: 'Structure in Deep Reinforcement Learning: Survey & Open Problems (arXiv:2306.16021)',
              url: 'https://arxiv.org/abs/2306.16021',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Open challenge: Sample efficiency & zero-shot generalization in real-world RL.'
            },
            {
              id: Storage.uuid(),
              title: 'XGBoost: A Scalable Tree Boosting System (arXiv:1603.02754)',
              url: 'https://arxiv.org/abs/1603.02754',
              type: 'scratch',
              status: 'to-read',
              notes: 'Build from scratch in NumPy: 2nd-order Taylor gradient + Hessian tree splitting + regularization.'
            },
            {
              id: Storage.uuid(),
              title: 'Random Forests (Breiman, 2001)',
              url: 'https://link.springer.com/article/10.1023/A:1010933404324',
              type: 'paper',
              status: 'to-read',
              notes: 'Foundational ensemble paper: bootstrap aggregation + random feature subsampling.'
            },
            {
              id: Storage.uuid(),
              title: 'A Few Useful Things to Know About Machine Learning (Domingos, 2012)',
              url: 'https://homes.cs.washington.edu/~pedrod/papers/cacm12.pdf',
              type: 'paper',
              status: 'to-read',
              notes: 'Must-read classic on bias-variance, curse of dimensionality, and feature engineering.'
            }
          ],
          notes: 'Click "🔄 Re-extract Full Playlist" on the playlist header to pull all 100+ individual video links automatically from YouTube!\n\nFocus rule: Implement Linear/Logistic Regression, Decision Trees, K-Means, and Gradient Boosting in pure NumPy before using sklearn.'
        },
        {
          id: 'subj-dl',
          name: 'Deep Learning',
          color: '#2196F3',
          playlists: [
            {
              id: 'pl-dl-campusx',
              url: 'https://www.youtube.com/playlist?list=PLKnIA16_RmvYuZauWaPlRTC54KxSNLtNn',
              title: '100 Days of Deep Learning (CampusX)',
              videos: [
                { id: Storage.uuid(), videoId: '', title: 'Perceptron, Loss Functions & Multi-Layer Perceptron (MLP)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Backpropagation (Parts 1–3) & Gradient Descent Variants', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Vanishing/Exploding Gradients, Normalization & Dropout', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'CNNs: Convolution, Padding, Strides, Pooling & LeNet-5', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'CNN Backprop, Transfer Learning & ImageNet Pretrained Models', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'RNNs, BPTT & Vanishing Gradient in Sequences', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'LSTM, GRU, Stacked & Bidirectional RNNs', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Encoder-Decoder Seq2Seq & Bahdanau/Luong Attention', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Self-Attention, Multi-Head Attention & Positional Encoding', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Full Transformer Architecture (Encoder, Masked Decoder, Cross-Attention)', completed: false, revision: false, notes: '' }
              ]
            }
          ],
          materials: [
            {
              id: Storage.uuid(),
              title: 'Attention Is All You Need (Vaswani et al., arXiv:1706.03762)',
              url: 'https://arxiv.org/abs/1706.03762',
              type: 'scratch',
              status: 'to-read',
              notes: 'Build from scratch in PyTorch: Scaled Dot-Product Attention, Multi-Head Attention, Positional Encoding, Encoder-Decoder.'
            },
            {
              id: Storage.uuid(),
              title: 'Open Problems in Mechanistic Interpretability (Sharkey, Nanda et al., arXiv:2501.16496)',
              url: 'https://arxiv.org/abs/2501.16496',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Active frontier: Reverse-engineering superposition, polysemantic neurons, and causal circuits in LLMs.'
            },
            {
              id: Storage.uuid(),
              title: 'Deep Residual Learning for Image Recognition — ResNet (arXiv:1512.03385)',
              url: 'https://arxiv.org/abs/1512.03385',
              type: 'scratch',
              status: 'to-read',
              notes: 'Build ResNet-18 from scratch to master skip connections and gradient flow.'
            },
            {
              id: Storage.uuid(),
              title: 'Denoising Diffusion Probabilistic Models — DDPM (arXiv:2006.11239)',
              url: 'https://arxiv.org/abs/2006.11239',
              type: 'scratch',
              status: 'to-read',
              notes: 'Build a minimal diffusion model from scratch on MNIST/CIFAR-10.'
            },
            {
              id: Storage.uuid(),
              title: 'Auto-Encoding Variational Bayes — VAE (arXiv:1312.6114)',
              url: 'https://arxiv.org/abs/1312.6114',
              type: 'scratch',
              status: 'to-read',
              notes: 'Implement ELBO loss + reparameterization trick from scratch.'
            },
            {
              id: Storage.uuid(),
              title: 'LoRA: Low-Rank Adaptation of Large Language Models (arXiv:2106.09685)',
              url: 'https://arxiv.org/abs/2106.09685',
              type: 'paper',
              status: 'to-read',
              notes: 'Parameter-efficient fine-tuning via low-rank weight updates.'
            }
          ],
          notes: 'Click "🔄 Re-extract Full Playlist" to pull every individual CampusX Deep Learning lecture!\n\nBuild-from-scratch order:\n1. Micrograd-style autograd engine\n2. MLP + Backprop in NumPy\n3. MiniGPT / Transformer from Vaswani et al.'
        },
        {
          id: 'subj-rag',
          name: 'RAG & GenAI',
          color: '#9C27B0',
          playlists: [
            {
              id: 'pl-rag-campusx',
              url: 'https://www.youtube.com/playlist?list=PLKnIA16_RmvaTbihpo4MtzVm4XOQa0ER0',
              title: 'Generative AI using LangChain & RAG (CampusX)',
              videos: [
                { id: Storage.uuid(), videoId: '', title: 'LangChain Overview, Language Models & Embedding Models', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Prompts, Prompt Templates & Dynamic Chat Prompts', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Structured Output & Output Parsers (JSON, Pydantic)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Chains & LangChain Runnables (LCEL)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Document Loaders & Text Splitters (Chunking Strategies)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Vector Stores & Similarity Search (FAISS, Chroma)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Retrievers: MMR, Multi-Query & Contextual Compression', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'End-to-End RAG System (YouTube Q&A Chatbot)', completed: false, revision: false, notes: '' },
                { id: Storage.uuid(), videoId: '', title: 'Tools, Tool Calling & AI Agents in LangChain', completed: false, revision: false, notes: '' }
              ]
            }
          ],
          materials: [
            {
              id: Storage.uuid(),
              title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP (Lewis et al., arXiv:2005.11401)',
              url: 'https://arxiv.org/abs/2005.11401',
              type: 'paper',
              status: 'to-read',
              notes: 'The original RAG paper — understand RAG-Sequence vs RAG-Token.'
            },
            {
              id: Storage.uuid(),
              title: 'Self-RAG: Learning to Retrieve, Generate, and Critique (arXiv:2310.11511)',
              url: 'https://arxiv.org/abs/2310.11511',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Solves blind retrieval: reflection tokens decide WHEN to retrieve and verify faithfulness.'
            },
            {
              id: Storage.uuid(),
              title: 'Corrective Retrieval Augmented Generation — CRAG (arXiv:2401.15884)',
              url: 'https://arxiv.org/abs/2401.15884',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Handles bad/noisy retrieved chunks via retrieval evaluator + web fallback.'
            },
            {
              id: Storage.uuid(),
              title: 'Lost in the Middle: How Language Models Use Long Contexts (arXiv:2307.03172)',
              url: 'https://arxiv.org/abs/2307.03172',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Unsolved U-shaped attention bias: LLMs miss facts placed in the middle of long contexts.'
            },
            {
              id: Storage.uuid(),
              title: 'RAPTOR: Recursive Abstractive Processing for Tree-Organized Retrieval (arXiv:2401.18059)',
              url: 'https://arxiv.org/abs/2401.18059',
              type: 'paper',
              status: 'to-read',
              notes: 'Hierarchical summarization trees for multi-hop / thematic queries.'
            },
            {
              id: Storage.uuid(),
              title: 'From Local to Global: A Graph RAG Approach (Microsoft, arXiv:2404.16130)',
              url: 'https://arxiv.org/abs/2404.16130',
              type: 'open-problem',
              status: 'to-read',
              notes: 'Knowledge-graph + community summaries for global sensemaking over corpora.'
            },
            {
              id: Storage.uuid(),
              title: 'ColBERT: Efficient & Effective Passage Search via Contextualized Late Interaction (arXiv:2004.12832)',
              url: 'https://arxiv.org/abs/2004.12832',
              type: 'scratch',
              status: 'to-read',
              notes: 'Build token-level MaxSim late interaction retriever vs standard single-vector cosine search.'
            }
          ],
          notes: 'Key open RAG research areas to explore:\n1. Retriever-Generator Preference Alignment\n2. Multi-hop reasoning across disconnected chunks\n3. Adversarial context poisoning & Secure RAG\n4. Hybrid BM25 + Dense + Reranker evaluation'
        }
      ]
    };
  }

  function getSampleProjects() {
    return {
      projects: [
        {
          id: 'proj-scratch-rag',
          title: 'Mini-RAG + Hybrid Reranker From Scratch (No LangChain)',
          description: 'Build a complete RAG engine from scratch using only Python, NumPy/PyTorch, BM25, dense embeddings, and reciprocal rank fusion — then benchmark against Self-RAG / CRAG ideas on multi-hop questions.',
          tags: ['RAG', 'From-Scratch', 'Research', 'Python'],
          status: 'planning',
          priority: 'high',
          startDate: new Date().toISOString().slice(0, 10),
          targetDate: '',
          tasks: [
            { id: Storage.uuid(), text: 'Implement semantic + recursive text chunker with overlap', completed: false },
            { id: Storage.uuid(), text: 'Implement BM25 sparse retriever from scratch (TF-IDF + length norm)', completed: false },
            { id: Storage.uuid(), text: 'Implement dense cosine similarity + HNSW / FAISS index', completed: false },
            { id: Storage.uuid(), text: 'Combine sparse + dense via Reciprocal Rank Fusion (RRF)', completed: false },
            { id: Storage.uuid(), text: 'Add a lightweight retrieval confidence evaluator (CRAG-style)', completed: false },
            { id: Storage.uuid(), text: 'Evaluate faithfulness & multi-hop accuracy on HotpotQA subset', completed: false }
          ],
          resources: [
            { id: Storage.uuid(), type: 'paper', title: 'Original RAG Paper (arXiv:2005.11401)', url: 'https://arxiv.org/abs/2005.11401' },
            { id: Storage.uuid(), type: 'paper', title: 'CRAG: Corrective RAG (arXiv:2401.15884)', url: 'https://arxiv.org/abs/2401.15884' },
            { id: Storage.uuid(), type: 'paper', title: 'Lost in the Middle (arXiv:2307.03172)', url: 'https://arxiv.org/abs/2307.03172' }
          ],
          notes: 'Hypothesis:\nStandard single-vector dense retrieval fails on exact entity names & multi-hop queries.\nCombining BM25 + Dense + Confidence Gate (CRAG) without framework bloat should measurably improve Faithfulness and Context Recall.\n\nMetrics to log:\n- Hit@5\n- MRR\n- Faithfulness (LLM-as-judge)\n- Latency per query'
        },
        {
          id: 'proj-transformer-scratch',
          title: 'Transformer & NanoGPT From Scratch (PyTorch)',
          description: 'Implement Attention Is All You Need (Vaswani et al.) line-by-line from scratch in PyTorch: BPE tokenizer, Multi-Head Causal Self-Attention, RoPE / Sinusoidal PE, LayerNorm, and training loop.',
          tags: ['Deep Learning', 'Transformers', 'From-Scratch', 'PyTorch'],
          status: 'planning',
          priority: 'high',
          startDate: new Date().toISOString().slice(0, 10),
          targetDate: '',
          tasks: [
            { id: Storage.uuid(), text: 'Read Vaswani et al. (2017) & annotate tensor shapes', completed: false },
            { id: Storage.uuid(), text: 'Implement Scaled Dot-Product & Multi-Head Attention module', completed: false },
            { id: Storage.uuid(), text: 'Implement Causal Masking & Transformer Decoder Block', completed: false },
            { id: Storage.uuid(), text: 'Train character/BPE LM on TinyShakespeare and plot loss curve', completed: false },
            { id: Storage.uuid(), text: 'Inspect attention heads visually (mechanistic interpretability)', completed: false }
          ],
          resources: [
            { id: Storage.uuid(), type: 'paper', title: 'Attention Is All You Need (arXiv:1706.03762)', url: 'https://arxiv.org/abs/1706.03762' },
            { id: Storage.uuid(), type: 'paper', title: 'Open Problems in Mechanistic Interpretability (arXiv:2501.16496)', url: 'https://arxiv.org/abs/2501.16496' }
          ],
          notes: 'Focus on tensor shapes at every layer:\n(B, T, C) -> Q, K, V: (B, n_heads, T, head_dim)\nAttention scores: (B, n_heads, T, T) scaled by 1/sqrt(head_dim).'
        }
      ]
    };
  }

  function loadIfFirstRun() {
    if (localStorage.getItem(Storage.KEYS.initialized)) return;
    const existingStudy = Storage.get('study');
    const existingProjects = Storage.get('projects');

    if (existingStudy.subjects.length === 0) {
      Storage.set('study', getSampleStudy());
    }
    if (existingProjects.projects.length === 0) {
      Storage.set('projects', getSampleProjects());
    }
    localStorage.setItem(Storage.KEYS.initialized, '1');
  }

  function forceLoadSample() {
    const study = Storage.get('study');
    const sampleStudy = getSampleStudy();
    const existingNames = new Set(study.subjects.map(s => s.name));
    sampleStudy.subjects.forEach(s => {
      if (!existingNames.has(s.name)) study.subjects.push(s);
    });
    Storage.set('study', study);

    const proj = Storage.get('projects');
    const sampleProj = getSampleProjects();
    const existingTitles = new Set(proj.projects.map(p => p.title));
    sampleProj.projects.forEach(p => {
      if (!existingTitles.has(p.title)) proj.projects.push(p);
    });
    Storage.set('projects', proj);
  }

  return { loadIfFirstRun, forceLoadSample };
})();
