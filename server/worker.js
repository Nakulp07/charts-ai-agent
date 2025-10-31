import {Worker} from 'bullmq';
import { QdrantVectorStore } from "@langchain/qdrant";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import {GoogleGenerativeAIEmbeddings} from "@langchain/google-genai"

const worker = new Worker(
  "file-upload-queue", 
  async job => {
    console.log(`job : ${job.data}`);
    const data = JSON.parse(job.data);

    // load the pdf
    const loader = new PDFLoader(data.path);
    const docs = await loader.load({});
    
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

    await vectorStore.addDocuments(docs);
    console.log("documents are added to vector strore")
  },
  {
    concurrency: 100,
    connection: {
      host: 'localhost',
      port: 6379
    }
  }
);

