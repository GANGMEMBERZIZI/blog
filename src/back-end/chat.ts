import express from "express";
const router=express.Router();
import path from "path";
import {pool} from './main.js';
import multer from 'multer';
import { JwtPayload } from 'jsonwebtoken';
import {OpenAI} from "openai";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { authenticateToken } from './auth.js';
const upload=multer({
    storage: multer.memoryStorage(),
    limits:{
        fileSize:20 * 1024 * 1024,
        files:9
    }
});
const s3Client=new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
    },
}); 
declare global{
    namespace Express{
        interface Request{
            user?: JwtPayload;
        }
    }
}
let _openai: OpenAI | null = null;
function getOpenAI(): OpenAI {
    if (!_openai) {
        _openai = new OpenAI({
            baseURL: "https://open.bigmodel.cn/api/paas/v4/",
            apiKey: process.env.API_KEY,
        });
    }
    return _openai;
}
router.post("/",authenticateToken,upload.array('files',9),async(req,res)=>{
    try{
        let userMessage=req.body.message||"";
        const currentUserId=req.user?.id;
        const files=req.files as Express.Multer.File[];
        if(!currentUserId){
            return res.status(401).json({ status: "error", message: "拒绝访问！" });
        }
        const filesUrl:string[]=[];
        let codeContext = "";
        if(files && files.length > 0){
            await Promise.all(files.map(async(file)=>{
                const ext = path.extname(file.originalname).toLowerCase();
                if (file.mimetype.startsWith('image/')) {
                    const cloudFileName = `ai/${Date.now()}-${file.originalname}`;
                    const uploadCommand = new PutObjectCommand({
                        Bucket: process.env.R2_BUCKET_NAME,
                        Key: cloudFileName,
                        Body: file.buffer,
                        ContentType: file.mimetype
                    });
                    await s3Client.send(uploadCommand);
                    filesUrl.push(`${process.env.R2_PUBLIC_DOMAIN}/${cloudFileName}`);
                }else if(['.js', '.ts', '.rs', '.c', '.cpp', '.txt', '.json', '.md','.py','.java','.go','.jsx','.tsx','.sql','.yaml','.yml','.toml','.xml','.html','.css','.sh','.hs'].includes(ext)){
                    const fileString = file.buffer.toString('utf-8');
                    codeContext += `\n[FILE_CONTENT_START: ${file.originalname}]\n${fileString}\n[FILE_CONTENT_END]\n`;
                }else{
                    codeContext += `\n[用户上传了不支持解析的文件 ${file.originalname}]\n`;
                }
            }));
        }
        if (codeContext !== "") {
            userMessage = `${codeContext}\n${userMessage}`;
        }
        const query1=`INSERT INTO AIhistory (user_id, role, content,attachments) VALUES ($1,'user',$2,$3)`;
        await pool.query(query1, [currentUserId, userMessage,filesUrl]);
        const historyQuery = `SELECT role, content,attachments FROM AIhistory WHERE user_id = $1 ORDER BY id ASC`;
        const historyResult = await pool.query(historyQuery, [currentUserId]);
        const apiMessage: OpenAI.Chat.ChatCompletionMessageParam[] = [
        {role:"system",content:"你是姬野星奏"} 
        ];
        for(let row of historyResult.rows){
            const role = row.role === 'sena' ? 'assistant' : 'user';
            if(!row.attachments || row.attachments.length === 0){
                apiMessage.push({
                role,
                content: row.content
                });
            }else{
                const multContent:any[]=[{ type: 'text', text: row.content }];
                for(let url of row.attachments){
                    multContent.push({
                        type: 'image_url',
                        image_url: { url } 
                    });
                }
                apiMessage.push({role,content: multContent});
            }
        }
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control','no-cache');
        res.setHeader('Connection','keep-alive');
        const stream = await getOpenAI().chat.completions.create({
        messages: apiMessage,
        model: "glm-4.6v-flash",
        stream:true,
        tools: [
                {
                    type: "web_search",
                    web_search: {
                        enable: true 
                    }
                }as any
            ]
  });
  let fullSenaMessage="";
  for await (const chunk of stream){
    const word=chunk.choices[0]?.delta?.content||"";
    res.write(word);
    fullSenaMessage+=word;
  }
  const query2 = `INSERT INTO AIhistory (user_id, role, content) VALUES ($1, 'sena', $2)`;
  await pool.query(query2, [currentUserId, fullSenaMessage]);
  res.end();
    }
    catch(error){
        console.error("星际召唤异常:", error);
       if (!res.headersSent) {
            res.status(500).json({ status: "error", message: "星际链路断裂" });
        } else {
            res.end();
        }
    }
});
router.get("/",authenticateToken,async(req,res)=>{
    try{
    const currentUserId=req.user?.id;
    const historyQuery = `SELECT role, content,attachments FROM AIhistory WHERE user_id = $1 ORDER BY id ASC`;
    const result = await pool.query(historyQuery, [currentUserId]);
    res.json({
            data: result.rows
        });
    }
    catch(error){
        res.status(500).send("查询失败");
    }
});
export default router;