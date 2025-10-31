import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { Queue } from 'bullmq';
import {GoogleGenerativeAIEmbeddings} from "@langchain/google-genai"
import { QdrantVectorStore } from "@langchain/qdrant";
import { GoogleGenAI } from "@google/genai";

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/')
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, `${uniqueSuffix}-${file.originalname}`)
  }
})

const upload = multer({ storage: storage })

const queue = new Queue("file-upload-queue", {
    connection: {
      host: 'localhost',
      port: 6379
    },
});

const retriever = ""

const app = express();
app.use(cors());

app.get('/', (req, res) => {
  res.send('Hello World!');
});

app.post('/upload/file', upload.single('file') ,async (req, res) =>  {
  await queue.add('process-file', JSON.stringify(
    { 
      fileName: req.file.originalname, 
      destination: req.file.dest, 
      path: req.file.path   
    })
  );
  return res.json({ message: 'File uploaded successfully'});
});

app.get("/chat", async (req, res) => {
  const userQuery = req.query.message;
  
  const embeddings = new GoogleGenerativeAIEmbeddings({
    model:"models/gemini-embedding-001", 
    apiKey:"AIzaSyDJVXa6S3OC38-k_nRgM8hMfl_pEh38zNQ"
  })

  const vectorStore = await QdrantVectorStore.fromExistingCollection(
    embeddings, 
    {
      url: "http://localhost:6333",
      collectionName: "langchainjs-testing",
    }
  );

  const ret = vectorStore.asRetriever({
    k:2
  });

  const context = await ret.invoke(userQuery);

  const SystemPrompt = `You are a helpful AI assistant who answers user query based on the available context from user uploaded pdf file
  If you do not have answer in context, answer on your own knowledge.
  Context : 
  ${JSON.stringify(context) }
  `
  const geminiLLM = new GoogleGenAI({apiKey: "AIzaSyDJVXa6S3OC38-k_nRgM8hMfl_pEh38zNQ"});

  const response = await geminiLLM.models.generateContent({
    model: "gemini-2.5-flash",
    contents: userQuery,
    config: {
      systemInstruction: SystemPrompt,
    },
  });
  console.log(response.text);

  return res.json({ message: response.text, docs: response, context: context});
});

app.listen(8000, () => {
  console.log('Server is running on port 8000');
});