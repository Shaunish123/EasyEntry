import jwt from 'jsonwebtoken';

export const authenticateToken = (req, res, next) =>{
    // get token from headers
    const authHeader = req.headers["authorization"];

    // extract token
    const token = authHeader && authHeader.split(" ")[1];

    // if no token stop (unauthorised)
    if(!token){
        return res.status(401).json({ error: "Access Denied: No Token Provided" });
    }

    // verify token
    jwt.verify(token, process.env.JWT_SECRET, (err, user)=>{
        if(err){
            console.warn('⚠️ Invalid token attempt:', err.message);
            return res.status(403).json({ error: "Access Denied: Invalid or Expired Token" });
        }

        req.user = user;

        next();
    });
};