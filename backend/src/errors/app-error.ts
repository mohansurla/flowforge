export class AppError extends Error{
    constructor(
        message:string,
        public statusCode:number,
        public code:string,
        public isOperational: boolean = true
    )
    {   
    super(message);
    // Object.setPrototypeOf(this, new.target.prototype);
    this.name="AppError";
    }
}